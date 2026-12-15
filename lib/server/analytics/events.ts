import { env } from "cloudflare:workers";
import { and, eq, isNotNull, like, lt, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { analyticsEvents, profileDocuments, profiles, rateLimits } from "@/db/schema";
import { recoveryDigest } from "@/lib/server/recovery/recovery-tokens";

const db = drizzle(env.DB);
export async function allowAnalyticsClient(
  ip: string,
  profileId: string,
  now: number,
  purpose: "analytics" | "unlock" = "analytics",
) {
  const digest = await recoveryDigest(`${purpose}:${Math.floor(now / 86_400_000)}:${ip}`);
  const windowMs = 60_000;
  async function increment(key: string, limit: number) {
    const [row] = await db
      .insert(rateLimits)
      .values({ id: crypto.randomUUID(), key, count: 1, lastRequest: now })
      .onConflictDoUpdate({
        target: rateLimits.key,
        set: {
          count: sql`case when ${rateLimits.lastRequest} <= ${now - windowMs} then 1 else ${rateLimits.count} + 1 end`,
          lastRequest: sql`case when ${rateLimits.lastRequest} <= ${now - windowMs} then excluded.last_request else ${rateLimits.lastRequest} end`,
        },
      })
      .returning({ count: rateLimits.count });
    return (row?.count ?? limit + 1) <= limit;
  }
  if (crypto.getRandomValues(new Uint8Array(1))[0] === 0)
    await db
      .delete(rateLimits)
      .where(
        and(
          like(rateLimits.key, "analytics:%"),
          lt(rateLimits.lastRequest, now - 24 * 60 * 60 * 1000),
        ),
      );
  if (!(await increment(`analytics:client:${digest}`, 120))) return false;
  return increment(`analytics:profile:${profileId}:${digest}`, 30);
}
export async function findAnalyticsProfile(username: string, includeDocument: boolean) {
  const [row] = await db
    .select({
      id: profiles.id,
      analyticsEnabled: profiles.analyticsEnabled,
      analyticsPrunedAt: profiles.analyticsPrunedAt,
      publishedJson: includeDocument ? profileDocuments.publishedJson : sql<null>`null`,
    })
    .from(profiles)
    .innerJoin(profileDocuments, eq(profileDocuments.profileId, profiles.id))
    .where(
      and(
        eq(profiles.username, username),
        eq(profiles.status, "active"),
        isNotNull(profileDocuments.publishedJson),
      ),
    )
    .limit(1);
  return row;
}
export async function pruneAnalytics(profileId: string, now: number) {
  const claimed = await db
    .update(profiles)
    .set({ analyticsPrunedAt: now })
    .where(
      and(eq(profiles.id, profileId), lt(profiles.analyticsPrunedAt, now - 24 * 60 * 60 * 1000)),
    )
    .returning({ id: profiles.id });
  if (!claimed.length) return;
  // Each deletion updates the hourly totals. Bound the time any one statement
  // holds the database, and leave headroom for other operations on this request.
  const batchSize = 2_000;
  const cutoff = now - 90 * 86_400_000;
  let finished = false;
  try {
    for (let batch = 0; batch < 24; batch++) {
      const result = await db.run(sql`DELETE FROM analytics_events WHERE rowid IN (
        SELECT rowid FROM analytics_events
        WHERE profile_id = ${profileId} AND occurred_at < ${cutoff}
        ORDER BY occurred_at LIMIT ${batchSize}
      )`);
      // Trigger writes can inflate the count. A count below the limit still
      // guarantees that the delete exhausted its range.
      if (result.meta.changes < batchSize) {
        finished = true;
        break;
      }
    }
  } finally {
    // Let the next event resume a backlog or retry a failed cleanup.
    if (!finished) {
      await db
        .update(profiles)
        .set({ analyticsPrunedAt: 0 })
        .where(and(eq(profiles.id, profileId), eq(profiles.analyticsPrunedAt, now)));
    }
  }
}
export async function recordAnalyticsEvent(input: {
  profileId: string;
  kind: "view" | "click";
  blockId: string | null | undefined;
  occurredAt: number;
  referrerHost: string | null;
  socialTarget: string | null;
  socialLabel: string | null;
}) {
  const result =
    await db.run(sql`INSERT INTO analytics_events (id, profile_id, kind, block_id, occurred_at, referrer_host, social_target, social_label)
    SELECT ${crypto.randomUUID()}, ${input.profileId}, ${input.kind}, ${input.blockId}, ${input.occurredAt}, ${input.referrerHost}, ${input.socialTarget}, ${input.socialLabel}
    WHERE (SELECT COUNT(*) FROM analytics_events WHERE profile_id = ${input.profileId} AND occurred_at >= ${input.occurredAt - 60_000}) < 300
      AND EXISTS (SELECT 1 FROM profiles WHERE id = ${input.profileId} AND analytics_enabled = 1)`);
  return result.meta.changes > 0;
}
