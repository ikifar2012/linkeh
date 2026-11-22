import { publicFaviconHost } from "@/lib/profile/link-icons";

export const ICON_CACHE_CONTROL =
  "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400";
const missingIcon = () =>
  new Response(null, { status: 404, headers: { "cache-control": "public, max-age=300" } });

/** A fixed upstream avoids fetching arbitrary user-supplied URLs on the server. */
export async function fetchLinkIcon(input: string): Promise<Response> {
  const host = publicFaviconHost(input);
  if (!host) return new Response(null, { status: 400 });
  try {
    const response = await fetch(
      `https://icons.duckduckgo.com/ip3/${encodeURIComponent(host)}.ico`,
      { redirect: "manual", signal: AbortSignal.timeout(4000), headers: { Accept: "image/*" } },
    );
    const type = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
    if (
      !response.ok ||
      !response.body ||
      !type ||
      !/^image\/(?:png|jpeg|webp|x-icon|vnd\.microsoft\.icon|gif|avif)$/.test(type)
    ) {
      await response.body?.cancel();
      return missingIcon();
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
          return missingIcon();
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }
    if (!size) return missingIcon();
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
    return missingIcon();
  }
}
