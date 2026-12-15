import { getRequestExecutionContext } from "vinext/shims/request-context";
import { linkIconPath, publicFaviconHost } from "@/lib/profile/link-icons";
import { fetchLinkIcon } from "@/lib/server/link-icon";

export const runtime = "edge";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const host = publicFaviconHost(url.searchParams.get("host") ?? "");
  if (!host) return new Response(null, { status: 400 });
  const cacheKey = new Request(new URL(linkIconPath(host), url));
  const cache =
    typeof caches === "undefined"
      ? undefined
      : (caches as CacheStorage & { default?: Cache }).default;
  try {
    const cached = await cache?.match(cacheKey);
    if (cached) return cached;
  } catch {
    /* Icon loading can continue if the cache is unavailable. */
  }
  const response = await fetchLinkIcon(host);
  try {
    if (cache) {
      const write = cache.put(cacheKey, response.clone()).catch(() => undefined);
      const context = getRequestExecutionContext();
      if (context) context.waitUntil(write);
      else await write;
    }
  } catch {
    /* The fetched icon is still usable without caching. */
  }
  return response;
}
