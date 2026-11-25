import type { Metadata } from "next";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { env } from "cloudflare:workers";
import { profileDocuments, profiles } from "@/db/schema";
import { migrateProfileDocument } from "@/lib/profile/schema";
import { profileMediaUrl } from "@/lib/profile/address";
import { resolveHostname } from "@/lib/server/hostname";
import { validateUsername } from "@/lib/username";

export type PublishedProfile = NonNullable<Awaited<ReturnType<typeof getPublishedProfile>>>;

/** Only the public marketing host or the matching creator host may serve a profile path. */
export async function profileForHost(username: string, host: string | null, baseDomain: string) {
  const normalized = validateUsername(username);
  if (!normalized.ok) return null;
  const resolution = await resolveHostname(host, baseDomain);
  if (
    resolution.kind !== "marketing" &&
    !(resolution.kind === "profile" && resolution.username === normalized.username)
  )
    return null;
  return getPublishedProfile(normalized.username);
}

export function profileMetadata(
  profile: PublishedProfile,
  host: string | null,
  baseDomain: string,
): Metadata {
  const { displayName, bio, avatar, favicon } = profile.document.profile;
  const description = bio || `Find ${displayName} online.`;
  const localPort = baseDomain === "localhost" ? (/:(\d+)$/.exec(host ?? "")?.[1] ?? "") : "";
  // Callers resolve the host against a verified domain before rendering a profile.
  const requestedHost = (host ?? "").toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");
  const isCustomHost =
    baseDomain !== "localhost" &&
    requestedHost !== baseDomain &&
    !requestedHost.endsWith(`.${baseDomain}`);
  const canonical =
    baseDomain === "localhost"
      ? `http://${profile.username}.localhost${localPort ? `:${localPort}` : ""}/`
      : isCustomHost
        ? `https://${requestedHost}/`
        : `https://${profile.username}.${baseDomain}/`;
  const image = avatar
    ? profileMediaUrl(avatar, host, baseDomain, marketingUrl(host, baseDomain))
    : undefined;
  const icon = favicon
    ? profileMediaUrl(favicon, host, baseDomain, marketingUrl(host, baseDomain))
    : image;
  return {
    title: `${displayName} · Linkeh`,
    description,
    alternates: { canonical },
    icons: icon ? { icon: [{ url: icon }] } : undefined,
    openGraph: {
      title: displayName,
      description,
      url: canonical,
      type: "website",
      siteName: "Linkeh",
      images: image ? [image] : undefined,
    },
    twitter: {
      card: "summary",
      title: displayName,
      description,
      images: image ? [image] : undefined,
    },
  };
}

export function marketingUrl(host: string | null, baseDomain: string): string {
  if (baseDomain.toLowerCase() !== "localhost") return `https://${baseDomain}`;
  const port = /:(\d+)$/.exec(host ?? "")?.[1];
  return `http://localhost${port ? `:${port}` : ""}/`;
}

export async function getPublishedProfile(username: string) {
  const normalized = validateUsername(username);
  if (!normalized.ok) return null;
  const db = drizzle((env as unknown as CloudflareEnv).DB);
  const [row] = await db
    .select({
      profile: profiles,
      document: profileDocuments,
    })
    .from(profiles)
    .innerJoin(profileDocuments, eq(profileDocuments.profileId, profiles.id))
    .where(and(eq(profiles.username, normalized.username), eq(profiles.status, "active")))
    .limit(1);
  if (!row?.document.publishedJson) return null;
  try {
    return {
      username: row.profile.username,
      document: migrateProfileDocument(JSON.parse(row.document.publishedJson)),
      publishedAt: row.document.publishedAt,
      analyticsEnabled: row.profile.analyticsEnabled,
    };
  } catch {
    return null;
  }
}
