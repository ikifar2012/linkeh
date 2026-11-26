import { and, eq, isNotNull, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { env } from "cloudflare:workers";
import { getRequestExecutionContext } from "vinext/shims/request-context";
import { customDomains, profiles, shortLinks } from "@/db/schema";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const base = env.BASE_DOMAIN.toLowerCase().replace(/\.$/, "");
  const host = new URL(request.url).hostname.toLowerCase().replace(/\.$/, "");
  if (
    !/^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/.test(slug) ||
    host === base ||
    host.endsWith(`.${base}`) ||
    host === "localhost" ||
    host === "127.0.0.1" ||
    host.endsWith(".localhost")
  ) {
    return new Response("Short link not found.", {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  }
  const [link] = await drizzle(env.DB)
    .select({
      id: shortLinks.id,
      destination: shortLinks.destination,
      analyticsEnabled: profiles.analyticsEnabled,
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
  if (!link)
    return new Response("Short link not found.", {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  if (!link.analyticsEnabled)
    return new Response(null, {
      status: 302,
      headers: {
        Location: link.destination,
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
      },
    });
  let referrer = "";
  try {
    const source = new URL(request.headers.get("referer") ?? "");
    const sourceHost = source.hostname.toLowerCase().replace(/\.$/, "");
    if (
      ["http:", "https:"].includes(source.protocol) &&
      !source.username &&
      !source.password &&
      sourceHost.length <= 253 &&
      sourceHost !== host &&
      sourceHost !== base &&
      !sourceHost.endsWith(`.${base}`) &&
      sourceHost !== "localhost" &&
      !sourceHost.endsWith(".localhost")
    )
      referrer = sourceHost;
  } catch {
    /* Direct visits have no referrer. */
  }
  const day = new Date().toISOString().slice(0, 10);
  // Bound cardinality even when an attacker supplies arbitrary Referer headers.
  const count = drizzle(env.DB)
    .run(
      sql`INSERT INTO short_link_clicks (short_link_id, day, referrer_host, clicks)
    SELECT ${link.id}, ${day}, CASE WHEN ${referrer} = '' OR EXISTS (
      SELECT 1 FROM short_link_clicks WHERE short_link_id = ${link.id} AND day = ${day} AND referrer_host = ${referrer}
    ) OR (SELECT COUNT(*) FROM short_link_clicks WHERE short_link_id = ${link.id} AND day = ${day}) < 25
    THEN ${referrer} ELSE '(other)' END, 1
    WHERE EXISTS (SELECT 1 FROM short_links l JOIN profiles p ON p.id = l.profile_id WHERE l.id = ${link.id} AND p.analytics_enabled = 1)
    ON CONFLICT (short_link_id, day, referrer_host) DO UPDATE SET clicks = clicks + 1`,
    )
    .catch((error: unknown) => {
      console.error("Short link analytics failed", error);
    });
  const context = getRequestExecutionContext();
  if (context) context.waitUntil(count);
  else await count;
  return new Response(null, {
    status: 302,
    headers: {
      Location: link.destination,
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
