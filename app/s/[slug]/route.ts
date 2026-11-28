import { env } from "cloudflare:workers";
import { getRequestExecutionContext } from "vinext/shims/request-context";
import { findPublicShortLink, recordShortLinkClick } from "@/lib/server/db/public-shortlinks";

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
  const link = await findPublicShortLink(slug, host);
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
  const count = recordShortLinkClick(link.id, day, referrer);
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
