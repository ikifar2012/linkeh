import { renderRobotsTxt } from "@/lib/server/seo/sitemap";
import { publicOrigin } from "@/lib/server/seo/origin";

export function GET(request: Request) {
  return new Response(renderRobotsTxt(publicOrigin(new URL(request.url).host)), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
