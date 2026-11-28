import { env } from "cloudflare:workers";
import { and, eq, lt, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { analyticsEvents, profileDocuments, profiles } from "@/db/schema";

const db = drizzle(env.DB);
export async function findAnalyticsProfile(username: string) {
  const [row] = await db
    .select({ profile: profiles, document: profileDocuments })
    .from(profiles)
    .innerJoin(profileDocuments, eq(profileDocuments.profileId, profiles.id))
    .where(and(eq(profiles.username, username), eq(profiles.status, "active")))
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
  if (claimed.length)
    await db
      .delete(analyticsEvents)
      .where(
        and(
          eq(analyticsEvents.profileId, profileId),
          lt(analyticsEvents.occurredAt, now - 90 * 24 * 60 * 60 * 1000),
        ),
      );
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
