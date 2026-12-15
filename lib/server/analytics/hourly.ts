import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { env } from "cloudflare:workers";
import { analyticsEvents, analyticsHourly } from "@/db/schema";

const hour = 3_600_000;
const db = drizzle(env.DB);

// A rolling comparison can begin mid-hour. Use raw events only for the two
// incomplete edges and never overlap them, even for a range under one hour.
export function trafficQuery(profileId: string, start: number, end: number, daily = false) {
  const first = Math.min(end, Math.ceil(start / hour) * hour);
  const last = Math.max(first, Math.floor(end / hour) * hour);
  const edge = (from: number, to: number) => sql`
    select occurred_at as stamp, kind = 'view' as views, kind = 'click' as clicks,
           kind = 'view' and referrer_host is null as unattributed
    from ${analyticsEvents}
    where profile_id = ${profileId} and occurred_at >= ${from} and occurred_at < ${to}`;
  const rows = sql`(
    select hour_start as stamp, views, clicks, unattributed from ${analyticsHourly}
    where profile_id = ${profileId} and hour_start >= ${first} and hour_start < ${last}
    union all ${edge(start, first)}
    union all ${edge(last, end)}
  )`;
  const day = sql<string>`date(stamp / 1000, 'unixepoch')`;
  const query = db
    .select({
      date: daily ? day : sql<string>`''`,
      views: sql<number>`coalesce(sum(views), 0)`,
      clicks: sql<number>`coalesce(sum(clicks), 0)`,
      unattributed: sql<number>`coalesce(sum(unattributed), 0)`,
    })
    .from(rows);
  return daily ? query.groupBy(day) : query;
}
