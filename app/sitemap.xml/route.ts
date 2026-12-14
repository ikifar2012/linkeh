import { and, eq, isNotNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { env } from "cloudflare:workers";
import { profileDocuments, profiles } from "@/db/schema";
import { privacyDetails } from "@/lib/server/privacy";
import { resolveHostname } from "@/lib/server/domains/resolve";
import { publicOrigin } from "@/lib/server/seo/origin";
import { renderSitemapXml, type SitemapEntry } from "@/lib/server/seo/sitemap";

export const dynamic = "force-dynamic";

const staticPaths = ["/", "/about", "/contact", "/privacy"] as const;

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = publicOrigin(url.host);
  const baseDomain = (env as unknown as CloudflareEnv).BASE_DOMAIN;
  const resolution = await resolveHostname(url.host, baseDomain);
  // Each creator host serves its own sitemap. Do not mix unrelated origins
  // or claim an invented modification date for static marketing pages.
  const staticPages: SitemapEntry[] = staticPaths
    .filter((path) => path !== "/privacy" || privacyDetails())
    .map((path) => ({ url: new URL(path, origin).href }));

  if (resolution.kind === "profile") {
    const db = drizzle((env as unknown as CloudflareEnv).DB);
    const [profile] = await db
      .select({ publishedAt: profileDocuments.publishedAt })
      .from(profiles)
      .innerJoin(profileDocuments, eq(profileDocuments.profileId, profiles.id))
      .where(
        and(
          eq(profiles.username, resolution.username),
          eq(profiles.status, "active"),
          isNotNull(profileDocuments.publishedJson),
        ),
      )
      .limit(1);
    if (!profile) return xmlResponse(renderSitemapXml([]));
    const page: SitemapEntry = { url: new URL("/", origin).href };
    if (profile.publishedAt) page.lastModified = new Date(profile.publishedAt);
    return xmlResponse(renderSitemapXml([page]));
  }
  return xmlResponse(renderSitemapXml(resolution.kind === "marketing" ? staticPages : []));
}

function xmlResponse(body: string) {
  return new Response(body, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
