import { cache } from "react";
import type { Metadata } from "next";
import { findPublishedProfile } from "@/lib/server/profile/public";
import { migrateProfileDocument } from "@/lib/profile/schema";
import { profileMediaUrl } from "@/lib/profile/address";
import { resolveHostname } from "@/lib/server/domains/resolve";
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
  const canonical = profileCanonicalUrl(profile, host, baseDomain);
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
      images: [image ?? "https://linkeh.ca/linkeh-icon.png"],
    },
    twitter: {
      card: "summary",
      title: displayName,
      description,
      images: image ? [image] : undefined,
    },
  };
}

export function profileCanonicalUrl(
  profile: PublishedProfile,
  host: string | null,
  baseDomain: string,
) {
  // Callers resolve the host against a verified domain before rendering a profile.
  const requestedHost = (host ?? "").toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");
  const localPort = /:(\d+)$/.exec(host ?? "")?.[1] ?? "";
  const isCustomHost =
    baseDomain !== "localhost" &&
    requestedHost !== baseDomain &&
    !requestedHost.endsWith(`.${baseDomain}`);
  return baseDomain === "localhost"
    ? `http://${profile.username}.localhost${localPort ? `:${localPort}` : ""}/`
    : isCustomHost
      ? `https://${requestedHost}/`
      : `https://${profile.username}.${baseDomain}/`;
}

export function marketingUrl(host: string | null, baseDomain: string): string {
  if (baseDomain.toLowerCase() !== "localhost") return `https://${baseDomain}`;
  const port = /:(\d+)$/.exec(host ?? "")?.[1];
  return `http://localhost${port ? `:${port}` : ""}/`;
}

export const getPublishedProfile = cache(async function getPublishedProfile(username: string) {
  const normalized = validateUsername(username);
  if (!normalized.ok) return null;
  const row = await findPublishedProfile(normalized.username);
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
});
