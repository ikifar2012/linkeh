import { trafficQuery } from "./hourly";
import { requestSession } from "@/lib/server/account/request-session";
import { and, eq, gte, lt, lte, isNotNull, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { env } from "cloudflare:workers";
import {
  analyticsEvents,
  profileDocuments,
  profiles,
  shortLinks,
  shortLinkClicks,
} from "@/db/schema";
import { safeMigrateProfileDocument } from "@/lib/profile/schema";
import { hasPaidAccess, requirePaidAccess } from "@/lib/server/billing/paid-access";
import { getOwnedProfile, getSelectedProfile } from "@/lib/server/profile/selection";
import {
  analyticsPeriod,
  customAnalyticsPeriod,
  type AnalyticsRange,
} from "@/lib/profile/analytics-period";
import { socialTargetKey } from "@/lib/profile/social-analytics";
import { socialPlatformNames } from "@/lib/profile/social-platforms";

export type AnalyticsSummary = {
  enabled: boolean;
  views30d: number;
  clicks30d: number;
  days: Array<{ date: string; views: number; clicks: number }>;
  topLinks: Array<{ blockId: string; title: string; clicks: number }>;
  referrers: Array<{ host: string; views: number }>;
  unattributedViews: number;
  otherReferrerViews: number;
  range: number;
  periodStart: number;
  periodEnd: number;
  username: string | null;
  creatorName: string | null;
  previous: { views: number; clicks: number } | null;
  shortLinks: Array<{ id: string; title: string; slug: string; clicks: number }>;
  shortLinkRedirects: number;
};

export async function loadAnalyticsOverview(): Promise<Pick<
  AnalyticsSummary,
  "enabled" | "views30d" | "clicks30d"
> | null> {
  const session = await requestSession();
  if (!session) return null;
  const [paid, profile] = await Promise.all([
    hasPaidAccess(session.user.id),
    getSelectedProfile(session.user.id),
  ]);
  if (!paid || !profile) return { enabled: false, views30d: 0, clicks30d: 0 };
  const period = analyticsPeriod(30);
  const [counts] = await trafficQuery(profile.id, period.start, period.end);
  return {
    enabled: profile.analyticsEnabled,
    views30d: counts.views,
    clicks30d: counts.clicks,
  };
}

export async function loadAnalytics(
  range: AnalyticsRange = 30,
  dates?: { from: string; to: string },
): Promise<AnalyticsSummary | null> {
  const session = await requestSession();
  if (!session) return null;
  await requirePaidAccess(session.user.id);
  const profile = await getSelectedProfile(session.user.id);
  return loadAnalyticsForProfile(profile, range, dates);
}

export async function loadAnalyticsForAgent(
  userId: string,
  profileId: string,
  range: AnalyticsRange = 30,
  dates?: { from: string; to: string },
): Promise<AnalyticsSummary | null> {
  if (!(await hasPaidAccess(userId))) return null;
  const profile = await getOwnedProfile(userId, profileId);
  if (!profile) return null;
  return loadAnalyticsForProfile(profile, range, dates);
}

async function loadAnalyticsForProfile(
  profile: typeof profiles.$inferSelect | null,
  range: AnalyticsRange,
  dates?: { from: string; to: string },
): Promise<AnalyticsSummary> {
  const db = drizzle(env.DB);
  const period = (dates && customAnalyticsPeriod(dates.from, dates.to)) || analyticsPeriod(range);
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
      range: period.days,
      periodStart: period.start,
      periodEnd: period.end,
      username: null,
      creatorName: null,
      previous: null,
      shortLinks: [],
      shortLinkRedirects: 0,
    };
  const now = period.end;
  const since = period.start;
  const compare = period.previousStart >= Date.now() - 90 * 86_400_000;
  const dailyQuery = trafficQuery(profile.id, since, now, true);
  const previousQuery = trafficQuery(profile.id, compare ? period.previousStart : since, since);
  const linksQuery = db
    .select({
      blockId: analyticsEvents.blockId,
      socialTarget: analyticsEvents.socialTarget,
      socialLabel: sql<string | null>`max(${analyticsEvents.socialLabel})`,
      clicks: sql<number>`count(*)`,
    })
    .from(analyticsEvents)
    .where(
      and(
        eq(analyticsEvents.profileId, profile.id),
        eq(analyticsEvents.kind, "click"),
        gte(analyticsEvents.occurredAt, since),
        lt(analyticsEvents.occurredAt, now),
      ),
    )
    .groupBy(analyticsEvents.blockId, analyticsEvents.socialTarget)
    .orderBy(sql`count(*) desc`)
    .limit(100);
  const publishedQuery = db
    .select({ json: profileDocuments.publishedJson })
    .from(profileDocuments)
    .where(eq(profileDocuments.profileId, profile.id))
    .limit(1);
  const referrersQuery = db
    .select({ host: analyticsEvents.referrerHost, views: sql<number>`count(*)` })
    .from(analyticsEvents)
    .where(
      and(
        eq(analyticsEvents.profileId, profile.id),
        eq(analyticsEvents.kind, "view"),
        gte(analyticsEvents.occurredAt, since),
        lt(analyticsEvents.occurredAt, now),
        isNotNull(analyticsEvents.referrerHost),
      ),
    )
    .groupBy(analyticsEvents.referrerHost)
    .orderBy(sql`count(*) desc`)
    .limit(100);
  const shortQuery = db
    .select({
      id: shortLinks.id,
      title: shortLinks.title,
      slug: shortLinks.slug,
      clicks: sql<number>`sum(${shortLinkClicks.clicks})`,
      total: sql<number>`sum(sum(${shortLinkClicks.clicks})) over ()`,
    })
    .from(shortLinkClicks)
    .innerJoin(shortLinks, eq(shortLinks.id, shortLinkClicks.shortLinkId))
    .where(
      and(
        eq(shortLinks.profileId, profile.id),
        gte(shortLinkClicks.day, new Date(since).toISOString().slice(0, 10)),
        lte(shortLinkClicks.day, new Date(Math.max(since, now - 1)).toISOString().slice(0, 10)),
      ),
    )
    .groupBy(shortLinks.id, shortLinks.title, shortLinks.slug)
    .orderBy(sql`sum(${shortLinkClicks.clicks}) desc`)
    .limit(100);
  const [daily, [previous], topLinks, [published], referrers, shortLinkRows] = await db.batch([
    dailyQuery,
    previousQuery,
    linksQuery,
    publishedQuery,
    referrersQuery,
    shortQuery,
  ]);
  const titles = new Map<string, string>();
  const socialTitles = new Map<string, string>();
  const clickedSocials = new Set(
    topLinks.filter((row) => row.socialTarget).map((row) => row.blockId),
  );
  let creatorName: string | null = null;
  if (published?.json) {
    try {
      const parsed = safeMigrateProfileDocument(JSON.parse(published.json));
      if (parsed.success) creatorName = parsed.data.profile.displayName;
      if (parsed.success)
        for (const block of parsed.data.blocks) {
          if (block.type === "link") titles.set(block.id, block.data.title);
          else if (block.type === "socials") {
            titles.set(block.id, "Social links (earlier clicks)");
            if (!clickedSocials.has(block.id)) continue;
            await Promise.all(
              block.data.items.map(async (item) => {
                const key = await socialTargetKey(item.platform, item.url);
                socialTitles.set(
                  `${block.id}:${key}`,
                  item.label || socialPlatformNames[item.platform] || "Social link",
                );
              }),
            );
          } else if (block.type === "image")
            titles.set(block.id, block.data.caption || block.data.alt || "Image link");
        }
    } catch {
      /* Keep historical clicks readable if the published document is unavailable. */
    }
  }
  const days = new Map<string, { date: string; views: number; clicks: number }>();
  const firstDay = new Date(since);
  firstDay.setUTCHours(0, 0, 0, 0);
  const lastDay = new Date(Math.max(since, now - 1));
  lastDay.setUTCHours(0, 0, 0, 0);
  for (let time = firstDay.getTime(); time <= lastDay.getTime(); time += 86_400_000) {
    const date = new Date(time).toISOString().slice(0, 10);
    days.set(date, { date, views: 0, clicks: 0 });
  }
  let views30d = 0;
  let clicks30d = 0;
  let unattributedViews = 0;
  for (const { date, views, clicks, unattributed } of daily) {
    days.set(date, { date, views, clicks });
    views30d += views;
    clicks30d += clicks;
    unattributedViews += unattributed;
  }
  const listedReferrerViews = referrers.reduce((total, item) => total + item.views, 0);
  return {
    enabled: profile.analyticsEnabled,
    views30d,
    clicks30d,
    days: [...days.values()],
    topLinks: topLinks.flatMap((item) =>
      item.blockId
        ? [
            {
              blockId: item.socialTarget ? `${item.blockId}:${item.socialTarget}` : item.blockId,
              title: item.socialTarget
                ? `Social: ${socialTitles.get(`${item.blockId}:${item.socialTarget}`) ?? item.socialLabel ?? "Removed social link"}`
                : (titles.get(item.blockId) ?? "Removed link"),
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
    range: period.days,
    periodStart: since,
    periodEnd: now,
    username: profile.username,
    creatorName,
    shortLinks: shortLinkRows.map(({ id, title, slug, clicks }) => ({ id, title, slug, clicks })),
    shortLinkRedirects: shortLinkRows[0]?.total ?? 0,
    previous: compare ? { views: previous.views, clicks: previous.clicks } : null,
  };
}
