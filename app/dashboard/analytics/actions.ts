"use server";

import { headers } from "next/headers";
import { and, eq, gte, isNotNull, isNull, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { env } from "cloudflare:workers";
import { analyticsEvents, profileDocuments } from "@/db/schema";
import { safeMigrateProfileDocument } from "@/lib/profile/schema";
import { hasPaidAccess, requirePaidAccess } from "@/lib/server/billing";
import { auth } from "@/lib/server/auth";
import { getSelectedProfile } from "@/lib/server/selected-profile";

export type AnalyticsSummary = {
  enabled: boolean;
  views30d: number;
  clicks30d: number;
  days: Array<{ date: string; views: number; clicks: number }>;
  topLinks: Array<{ blockId: string; title: string; clicks: number }>;
  referrers: Array<{ host: string; views: number }>;
  unattributedViews: number;
  otherReferrerViews: number;
};

export async function loadAnalyticsOverview(): Promise<Pick<
  AnalyticsSummary,
  "enabled" | "views30d" | "clicks30d"
> | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  if (!(await hasPaidAccess(session.user.id))) return { enabled: false, views30d: 0, clicks30d: 0 };
  const profile = await getSelectedProfile(session.user.id);
  if (!profile) return { enabled: false, views30d: 0, clicks30d: 0 };
  const since = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const counts = await drizzle(env.DB)
    .select({ kind: analyticsEvents.kind, count: sql<number>`count(*)` })
    .from(analyticsEvents)
    .where(and(eq(analyticsEvents.profileId, profile.id), gte(analyticsEvents.occurredAt, since)))
    .groupBy(analyticsEvents.kind);
  return {
    enabled: profile.analyticsEnabled,
    views30d: counts.find((item) => item.kind === "view")?.count ?? 0,
    clicks30d: counts.find((item) => item.kind === "click")?.count ?? 0,
  };
}

export async function loadAnalytics(): Promise<AnalyticsSummary | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  await requirePaidAccess(session.user.id);
  const db = drizzle(env.DB);
  const profile = await getSelectedProfile(session.user.id);
  if (!profile)
    return {
      enabled: false,
      views30d: 0,
      clicks30d: 0,
      days: [],
      topLinks: [],
      referrers: [],
      unattributedViews: 0,
      otherReferrerViews: 0,
    };
  const now = Date.now();
  const since = now - 30 * 24 * 60 * 60 * 1000;
  const counts = await db
    .select({ kind: analyticsEvents.kind, count: sql<number>`count(*)` })
    .from(analyticsEvents)
    .where(and(eq(analyticsEvents.profileId, profile.id), gte(analyticsEvents.occurredAt, since)))
    .groupBy(analyticsEvents.kind);
  const daily = await db
    .select({
      date: sql<string>`date(${analyticsEvents.occurredAt} / 1000, 'unixepoch')`,
      kind: analyticsEvents.kind,
      count: sql<number>`count(*)`,
    })
    .from(analyticsEvents)
    .where(and(eq(analyticsEvents.profileId, profile.id), gte(analyticsEvents.occurredAt, since)))
    .groupBy(sql`date(${analyticsEvents.occurredAt} / 1000, 'unixepoch')`, analyticsEvents.kind)
    .orderBy(sql`date(${analyticsEvents.occurredAt} / 1000, 'unixepoch')`);
  const topLinks = await db
    .select({ blockId: analyticsEvents.blockId, clicks: sql<number>`count(*)` })
    .from(analyticsEvents)
    .where(
      and(
        eq(analyticsEvents.profileId, profile.id),
        eq(analyticsEvents.kind, "click"),
        gte(analyticsEvents.occurredAt, since),
      ),
    )
    .groupBy(analyticsEvents.blockId)
    .orderBy(sql`count(*) desc`)
    .limit(10);
  const [published] = await db
    .select({ json: profileDocuments.publishedJson })
    .from(profileDocuments)
    .where(eq(profileDocuments.profileId, profile.id))
    .limit(1);
  const titles = new Map<string, string>();
  if (published?.json) {
    try {
      const parsed = safeMigrateProfileDocument(JSON.parse(published.json));
      if (parsed.success)
        for (const block of parsed.data.blocks) {
          if (block.type === "link") titles.set(block.id, block.data.title);
          else if (block.type === "socials") titles.set(block.id, "Social links");
          else if (block.type === "image")
            titles.set(block.id, block.data.caption || block.data.alt || "Image link");
        }
    } catch {
      /* Keep historical clicks readable if the published document is unavailable. */
    }
  }
  const referrers = await db
    .select({ host: analyticsEvents.referrerHost, views: sql<number>`count(*)` })
    .from(analyticsEvents)
    .where(
      and(
        eq(analyticsEvents.profileId, profile.id),
        eq(analyticsEvents.kind, "view"),
        gte(analyticsEvents.occurredAt, since),
        isNotNull(analyticsEvents.referrerHost),
      ),
    )
    .groupBy(analyticsEvents.referrerHost)
    .orderBy(sql`count(*) desc`)
    .limit(10);
  const [unattributed] = await db
    .select({ views: sql<number>`count(*)` })
    .from(analyticsEvents)
    .where(
      and(
        eq(analyticsEvents.profileId, profile.id),
        eq(analyticsEvents.kind, "view"),
        gte(analyticsEvents.occurredAt, since),
        isNull(analyticsEvents.referrerHost),
      ),
    );
  const days = new Map<string, { date: string; views: number; clicks: number }>();
  const firstDay = new Date(since);
  firstDay.setUTCHours(0, 0, 0, 0);
  const lastDay = new Date(now);
  lastDay.setUTCHours(0, 0, 0, 0);
  for (let time = firstDay.getTime(); time <= lastDay.getTime(); time += 86_400_000) {
    const date = new Date(time).toISOString().slice(0, 10);
    days.set(date, { date, views: 0, clicks: 0 });
  }
  for (const item of daily) {
    const entry = days.get(item.date) ?? { date: item.date, views: 0, clicks: 0 };
    entry[item.kind === "view" ? "views" : "clicks"] = item.count;
    days.set(item.date, entry);
  }
  const views30d = counts.find((item) => item.kind === "view")?.count ?? 0;
  const unattributedViews = unattributed?.views ?? 0;
  const listedReferrerViews = referrers.reduce((total, item) => total + item.views, 0);
  return {
    enabled: profile.analyticsEnabled,
    views30d,
    clicks30d: counts.find((item) => item.kind === "click")?.count ?? 0,
    days: [...days.values()],
    topLinks: topLinks.flatMap((item) =>
      item.blockId
        ? [
            {
              blockId: item.blockId,
              title: titles.get(item.blockId) ?? "Removed link",
              clicks: item.clicks,
            },
          ]
        : [],
    ),
    referrers: referrers.flatMap((item) =>
      item.host ? [{ host: item.host, views: item.views }] : [],
    ),
    unattributedViews,
    otherReferrerViews: Math.max(0, views30d - unattributedViews - listedReferrerViews),
  };
}
