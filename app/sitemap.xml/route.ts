import { and, eq, isNotNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { env } from "cloudflare:workers";
import { customDomains, profileDocuments, profiles } from "@/db/schema";
import { hasPaidAccess } from "@/lib/server/billing/paid-access";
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
  const staticPages: SitemapEntry[] = staticPaths.map((path) => ({
    url: new URL(path, origin).href,
    lastModified: new Date("2026-12-01T00:00:00.000Z"),
  }));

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
    if (profile?.publishedAt) staticPages[0].lastModified = new Date(profile.publishedAt);
    return xmlResponse(renderSitemapXml(staticPages));
  }
  if (resolution.kind !== "marketing") return xmlResponse(renderSitemapXml([]));

  const db = drizzle((env as unknown as CloudflareEnv).DB);
  const publicProfiles = await db
    .select({ username: profiles.username, publishedAt: profileDocuments.publishedAt })
    .from(profiles)
    .innerJoin(profileDocuments, eq(profileDocuments.profileId, profiles.id))
    .where(and(eq(profiles.status, "active"), isNotNull(profileDocuments.publishedJson)));

  const entries: SitemapEntry[] = publicProfiles.map((profile) => ({
    url: `https://${profile.username}.${baseDomain}/`,
    lastModified: profile.publishedAt ? new Date(profile.publishedAt) : undefined,
  }));
  const domains = await db
    .select({
      hostname: customDomains.hostname,
      ownerId: profiles.ownerId,
      publishedAt: profileDocuments.publishedAt,
    })
    .from(customDomains)
    .innerJoin(profiles, eq(customDomains.profileId, profiles.id))
    .innerJoin(profileDocuments, eq(profileDocuments.profileId, profiles.id))
    .where(
      and(
        eq(customDomains.status, "active"),
        isNotNull(customDomains.verifiedAt),
        eq(profiles.status, "active"),
        isNotNull(profileDocuments.publishedJson),
      ),
    );

  for (const domain of domains) {
    if (!(await hasPaidAccess(domain.ownerId))) continue;
    entries.push({
      url: `https://${domain.hostname}/`,
      lastModified: domain.publishedAt ? new Date(domain.publishedAt) : undefined,
    });
  }

  return xmlResponse(renderSitemapXml([...staticPages, ...entries]));
}

function xmlResponse(body: string) {
  return new Response(body, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
