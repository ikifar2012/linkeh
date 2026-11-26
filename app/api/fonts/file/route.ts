import { env } from "cloudflare:workers";
import { isGoogleFontPath } from "@/lib/profile/google-font-source";

export const runtime = "edge";
const headers = {
  "content-type": "font/woff2",
  "cache-control": "public, max-age=31536000, immutable",
  "x-content-type-options": "nosniff",
};

export async function GET(request: Request) {
  const path = new URL(request.url).searchParams.get("path") ?? "";
  if (!isGoogleFontPath(path)) return new Response("Font not found", { status: 404 });
  const key = `fonts/files${path}`;
  try {
    const cached = await env.MEDIA.get(key);
    if (cached) return new Response(cached.body, { headers });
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
