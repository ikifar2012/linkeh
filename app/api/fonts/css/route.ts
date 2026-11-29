import { env } from "cloudflare:workers";
import {
  googleFontRequestFamily,
  isGoogleFontFamily,
  localizeGoogleFontCss,
} from "@/lib/profile/google-font-source";

export const runtime = "edge";
const headers = {
  "content-type": "text/css; charset=utf-8",
  "cache-control": "public, max-age=86400",
  "x-content-type-options": "nosniff",
};

export async function GET(request: Request) {
  const family = new URL(request.url).searchParams.get("family") ?? "";
  if (!isGoogleFontFamily(family)) return new Response("Font not found", { status: 404 });
  const key = `fonts/css/v3/${encodeURIComponent(family)}.css`;
  try {
    const cached = await env.MEDIA.get(key);
    if (cached) return new Response(cached.body, { headers });
    const url = new URL("https://fonts.googleapis.com/css2");
    url.searchParams.set("family", googleFontRequestFamily(family));
    url.searchParams.set("display", "swap");
    const response = await fetch(url, {
      redirect: "manual",
      headers: {
        "user-agent":
          "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
      },
    });
    if (!response.ok) return new Response("Font unavailable", { status: 502 });
    const css = localizeGoogleFontCss(await response.text(), family);
    if (!css) return new Response("Font unavailable", { status: 502 });
    await env.MEDIA.put(key, css, { httpMetadata: { contentType: "text/css; charset=utf-8" } });
    return new Response(css, { headers });
  } catch {
    return new Response("Font unavailable", { status: 502 });
  }
}
