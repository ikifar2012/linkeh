import { and, eq, isNotNull, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { env } from "cloudflare:workers";
import { customDomains, profiles, shortLinks } from "@/db/schema";
import { hasPaidAccess } from "@/lib/server/billing/billing-service";

export async function findPublicShortLink(slug: string, host: string) {
  const [link] = await drizzle(env.DB)
    .select({
      id: shortLinks.id,
      destination: shortLinks.destination,
      analyticsEnabled: profiles.analyticsEnabled,
      ownerId: profiles.ownerId,
    })
    .from(shortLinks)
    .innerJoin(profiles, eq(shortLinks.profileId, profiles.id))
    .innerJoin(customDomains, eq(customDomains.profileId, profiles.id))
    .where(
      and(
        eq(shortLinks.slug, slug),
        eq(shortLinks.active, true),
        eq(profiles.status, "active"),
        eq(customDomains.hostname, host),
        eq(customDomains.status, "active"),
        isNotNull(customDomains.verifiedAt),
      ),
    )
    .limit(1);
  if (!link || !(await hasPaidAccess(link.ownerId))) return undefined;
  return { id: link.id, destination: link.destination, analyticsEnabled: link.analyticsEnabled };
}

export function recordShortLinkClick(id: string, day: string, referrer: string) {
  return drizzle(env.DB)
    .run(
      sql`INSERT INTO short_link_clicks (short_link_id, day, referrer_host, clicks)
    SELECT ${id}, ${day}, CASE WHEN ${referrer} = '' OR EXISTS (
      SELECT 1 FROM short_link_clicks WHERE short_link_id = ${id} AND day = ${day} AND referrer_host = ${referrer}
    ) OR (SELECT COUNT(*) FROM short_link_clicks WHERE short_link_id = ${id} AND day = ${day}) < 25
    THEN ${referrer} ELSE '(other)' END, 1
    WHERE EXISTS (SELECT 1 FROM short_links l JOIN profiles p ON p.id = l.profile_id WHERE l.id = ${id} AND p.analytics_enabled = 1)
    ON CONFLICT (short_link_id, day, referrer_host) DO UPDATE SET clicks = clicks + 1`,
    )
    .catch((error: unknown) => {
      console.error("Short link analytics failed", error);
    });
}
