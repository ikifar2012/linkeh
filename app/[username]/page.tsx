import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { env } from "cloudflare:workers";
import { PublicProfile } from "@/components/public-profile";
import {
  profileCanonicalUrl,
  profileForHost,
  profileMetadata,
  marketingUrl,
} from "@/lib/server/profile/view";

// The permitted profile depends on the request host, so never cache by path alone.
export const dynamic = "force-dynamic";
export const viewport: Viewport = { viewportFit: "cover" };

type ProfileParams = { params: Promise<{ username: string }> };

async function loadVisibleProfile({ params }: ProfileParams) {
  const { username } = await params;
  const host = (await headers()).get("host");
  const baseDomain = (env as unknown as CloudflareEnv).BASE_DOMAIN;
  const profile = await profileForHost(username, host, baseDomain);
  return { profile, host, baseDomain, marketingHref: marketingUrl(host, baseDomain) };
}

export async function generateMetadata(props: ProfileParams): Promise<Metadata> {
  const { profile, host, baseDomain } = await loadVisibleProfile(props);
  return profile
    ? profileMetadata(profile, host, baseDomain)
    : { title: "Profile not found · Linkeh" };
}

export default async function ProfilePage(props: ProfileParams) {
  const { profile, host, baseDomain, marketingHref } = await loadVisibleProfile(props);
  if (!profile) notFound();
  return (
    <PublicProfile
      profile={profile}
      marketingHref={marketingHref}
      profileUrl={profileCanonicalUrl(profile, host, baseDomain)}
    />
  );
}
