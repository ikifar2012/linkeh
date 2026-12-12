import { publicFaviconHost } from "@/lib/profile/link-icons";

export const ICON_CACHE_CONTROL =
  "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400";
const missingIcon = () =>
  new Response(null, { status: 404, headers: { "cache-control": "public, max-age=300" } });

/** Only contact fixed providers and never forward a link’s path or query. */
export async function fetchLinkIcon(input: string): Promise<Response> {
  const host = publicFaviconHost(input);
  if (!host) return new Response(null, { status: 400 });
  const primary = await fetchIconImage(
    `https://icons.duckduckgo.com/ip3/${encodeURIComponent(host)}.ico`,
  );
  if (primary) return primary;

  // The HTTPS origin matters for sites that only advertise an SVG icon over TLS.
  const fallback = new URL("https://t0.gstatic.com/faviconV2");
  fallback.search = new URLSearchParams({
    client: "SOCIAL",
    type: "FAVICON",
    fallback_opts: "TYPE,SIZE,URL",
    url: `https://${host}`,
    size: "64",
  }).toString();
  return (await fetchIconImage(fallback.href)) ?? missingIcon();
}

async function fetchIconImage(url: string): Promise<Response | null> {
  try {
    const response = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(4000),
      headers: { Accept: "image/*" },
    });
    const type = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
    if (
      !response.ok ||
      !response.body ||
      !type ||
      !/^image\/(?:png|jpeg|webp|x-icon|vnd\.microsoft\.icon|gif|avif)$/.test(type)
    ) {
      await response.body?.cancel();
      return null;
    }
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 128 * 1024) {
          await reader.cancel();
          return null;
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }
    if (!size) return null;
    const image = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      image.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return new Response(image, {
      headers: {
        "content-type": type,
        "cache-control": ICON_CACHE_CONTROL,
        "x-content-type-options": "nosniff",
        "content-security-policy": "default-src 'none'; sandbox",
      },
    });
  } catch {
    return null;
  }
}
