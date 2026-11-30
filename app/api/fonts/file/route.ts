import { env } from "cloudflare:workers";
import {
  fontFileUrl,
  googleFontFamiliesForPath,
  isGoogleFontFamily,
  isGoogleFontPath,
} from "@/lib/profile/google-font-source";
import { recoveryRateLimit } from "@/lib/server/recovery/recovery-rate-limit";

export const runtime = "edge";
const headers = {
  "content-type": "font/woff2",
  "cache-control": "public, max-age=31536000, immutable",
  "x-content-type-options": "nosniff",
};

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const path = params.get("path") ?? "";
  const family = params.get("family");
  if (!isGoogleFontPath(path)) return new Response("Font not found", { status: 404 });
  if (family && !isGoogleFontFamily(family)) return new Response("Font not found", { status: 404 });
  const key = `fonts/files${path}`;
  try {
    const families = family ? [family] : googleFontFamiliesForPath(path);
    let authorized = false;
    for (const candidate of families) {
      const cssKey = `fonts/css/${family ? "v3" : "v2"}/${encodeURIComponent(candidate)}.css`;
      const css = await env.MEDIA.get(cssKey);
      if (css && (await css.text()).includes(`url("${fontFileUrl(path, family ?? undefined)}")`)) {
        authorized = true;
        break;
      }
    }
    if (!authorized) return new Response("Font not found", { status: 404 });
    const cached = await env.MEDIA.get(key);
    if (cached) return new Response(cached.body, { headers });
    const ip = request.headers.get("cf-connecting-ip")?.trim() || "unknown";
    if (!(await recoveryRateLimit("font-cache", ip, 120, 60 * 60_000)))
      return new Response("Too many requests", {
        status: 429,
        headers: { "retry-after": "3600", "cache-control": "no-store" },
      });
    const response = await fetch(`https://fonts.gstatic.com${path}`, { redirect: "manual" });
    if (!response.ok || Number(response.headers.get("content-length")) > 8_000_000)
      return new Response("Font unavailable", { status: 502 });
    const data = await response.arrayBuffer();
    if (data.byteLength > 8_000_000) return new Response("Font unavailable", { status: 502 });
    await env.MEDIA.put(key, data, { httpMetadata: { contentType: "font/woff2" } });
    return new Response(data, { headers });
  } catch {
    return new Response("Font unavailable", { status: 502 });
  }
}
