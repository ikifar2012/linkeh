import { headers } from "next/headers";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { env } from "cloudflare:workers";
import { auth } from "@/lib/server/auth";
import { resolveHostname } from "@/lib/server/hostname";
import { HomeAddress } from "@/components/home-address";
import { HomeHero } from "@/components/home-hero";
import { PublicProfile } from "@/components/public-profile";
import { getPublishedProfile, profileMetadata, marketingUrl } from "@/lib/server/public-profile";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const host = (await headers()).get("host");
  const baseDomain = (env as unknown as CloudflareEnv).BASE_DOMAIN;
  const resolution = await resolveHostname(host, baseDomain);
  if (resolution.kind !== "profile") return {};
  const profile = await getPublishedProfile(resolution.username);
  return profile
    ? profileMetadata(profile, host, baseDomain)
    : { title: "Profile not found · Linkeh" };
}

export default async function Home() {
  const requestHeaders = await headers();
  const baseDomain = (env as unknown as CloudflareEnv).BASE_DOMAIN;
  const resolution = await resolveHostname(requestHeaders.get("host"), baseDomain);
  if (resolution.kind === "app") {
    const session = await auth.api.getSession({ headers: requestHeaders });
    if (session) redirect("/dashboard");
    redirect(marketingUrl(requestHeaders.get("host"), baseDomain));
  }
  if (resolution.kind === "profile") {
    const profile = await getPublishedProfile(resolution.username);
    if (!profile) notFound();
    return (
      <PublicProfile
        profile={profile}
        marketingHref={marketingUrl(requestHeaders.get("host"), baseDomain)}
      />
    );
  }
  if (resolution.kind === "invalid" || resolution.kind === "media") notFound();

  return (
    <main className="relative bg-canvas text-ink">
      <header className="absolute inset-x-0 top-0 z-20 px-4 pt-4 sm:px-6 sm:pt-6">
        <div className="home-nav mx-auto flex w-full max-w-5xl items-center justify-between rounded-full border border-white/15 px-5 py-2.5 sm:px-6">
          <a href="/" className="home-logo text-2xl font-semibold tracking-[-.07em]">
            linkeh<span className="home-logo-dot text-accent">.</span>
          </a>
          <nav aria-label="Main navigation" className="flex items-center gap-5">
            <a
              href="/login"
              className="home-nav-button rounded-full bg-white px-5 py-2.5 text-sm font-medium text-black"
            >
              Log in
            </a>
          </nav>
        </div>
      </header>
      <HomeHero>
        <p className="home-enter relative mb-7 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium tracking-wide text-ink">
          YOUR SPACE ON THE INTERNET <span className="ml-1 text-white/60">✳</span>
        </p>
        <h1 className="home-enter home-enter-heading relative text-5xl font-semibold leading-[1.06] tracking-[-.045em] sm:text-7xl">
          A little link.
          <br />A lot of you.
        </h1>
        <p className="home-enter home-enter-copy relative mt-6 max-w-md text-base leading-7 text-muted sm:text-lg">
          Everything you make, love, and share. All together in a place that feels like you.
        </p>
        <div className="home-enter home-enter-action relative w-full max-w-lg">
          <HomeAddress />
          <p className="mt-4 text-xs text-muted">Free to start · No code needed</p>
          <p className="mt-3 text-sm text-muted">
            Your own domain, too. <span className="text-ink">Custom domains on paid plans.</span>{" "}
            <span className="text-xs">Setup assisted.</span>
          </p>
        </div>
      </HomeHero>
      <footer className="border-t border-white/10 bg-canvas px-6 py-8">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
          <div>
            <a href="/" className="font-semibold tracking-[-.04em] text-ink">
              linkeh.
            </a>
            <span className="ml-3">A little space for everything you are.</span>
          </div>
          <nav aria-label="Footer navigation" className="flex gap-6">
            <a href="/login" className="hover:text-ink">
              Log in
            </a>
            <a href="/signup" className="hover:text-ink">
              Get started
            </a>
          </nav>
        </div>
      </footer>
    </main>
  );
}
