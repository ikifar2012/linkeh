import { GithubIcon } from "@/components/ui/github";
import { headers } from "next/headers";
import type { Metadata, Viewport } from "next";
import { notFound, redirect } from "next/navigation";
import { env } from "cloudflare:workers";
import { auth } from "@/lib/server/auth";
import { privacyDetails } from "@/lib/server/privacy";
import { resolveHostname } from "@/lib/server/domains/resolve";
import {
  HomeSessionProvider,
  HomeBrand,
  HomeNavAction,
  HomeHeroAction,
  HomeFooterActions,
} from "@/components/home-session";
import { HomeFeatures, homeDescription } from "@/components/home-features";
import { HomeExample } from "@/components/home-example";
import { HomeHero } from "@/components/home-hero";
import { PublicProfile } from "@/components/public-profile";
import {
  getPublishedProfile,
  profileCanonicalUrl,
  profileMetadata,
  marketingUrl,
} from "@/lib/server/profile/view";

export const dynamic = "force-dynamic";

export async function generateViewport(): Promise<Viewport> {
  const host = (await headers()).get("host");
  const baseDomain = (env as unknown as CloudflareEnv).BASE_DOMAIN;
  const resolution = await resolveHostname(host, baseDomain);
  return resolution.kind === "profile" ? { viewportFit: "cover" } : {};
}

export async function generateMetadata(): Promise<Metadata> {
  const host = (await headers()).get("host");
  const baseDomain = (env as unknown as CloudflareEnv).BASE_DOMAIN;
  const resolution = await resolveHostname(host, baseDomain);
  if (resolution.kind === "marketing") {
    const title = "Linkeh | Free Link in Bio Pages, Custom Domains & Analytics";
    const url = "https://linkeh.ca/";
    const images = ["https://linkeh.ca/linkeh-icon.png"];
    return {
      title,
      description: homeDescription,
      alternates: { canonical: url },
      openGraph: {
        title,
        description: homeDescription,
        type: "website",
        siteName: "Linkeh",
        url,
        images,
      },
      twitter: { card: "summary", title, description: homeDescription, images },
    };
  }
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
        profileUrl={profileCanonicalUrl(profile, requestHeaders.get("host"), baseDomain)}
      />
    );
  }
  if (resolution.kind === "invalid" || resolution.kind === "media") notFound();

  return (
    <HomeSessionProvider appUrl={(env as unknown as CloudflareEnv).APP_URL}>
      <main className="relative bg-canvas text-ink">
        <header className="absolute inset-x-0 top-0 z-20 px-4 pt-4 sm:px-6 sm:pt-6">
          <div className="home-nav mx-auto flex w-full max-w-6xl items-center justify-between rounded-full border border-white/15 gap-2 px-3 py-2.5 sm:px-6">
            <HomeBrand />
            <nav aria-label="Main navigation" className="flex items-center shrink-0 gap-1 sm:gap-6">
              <a
                href="#features"
                className="hidden min-h-11 items-center text-sm text-white/75 hover:text-white md:inline-flex"
              >
                Features
              </a>
              <a
                href="#pricing"
                className="hidden min-h-11 items-center text-sm text-white/75 hover:text-white md:inline-flex"
              >
                Pricing
              </a>
              <a
                href="https://github.com/ikifar2012/linkeh"
                aria-label="Linkeh on GitHub"
                title="Linkeh on GitHub"
                className="grid size-11 place-items-center rounded-full text-white/80 hover:bg-white/10 hover:text-white"
              >
                <GithubIcon />
              </a>
              <HomeNavAction />
            </nav>
          </div>
        </header>
        <HomeHero>
          <div className="mx-auto grid w-full max-w-6xl items-center gap-14 lg:grid-cols-[1.18fr_1fr] lg:gap-16">
            <div className="mx-auto w-full min-w-0 max-w-xl text-center lg:ml-0 lg:text-left">
              <h1 className="home-enter home-enter-heading text-[clamp(2rem,10vw,4.65rem)] lg:text-[min(6vw,4.65rem)] font-semibold leading-[1.02] tracking-[-.065em]">
                One link in bio.
                <br />
                <span className="text-[#a9cdf7]">All your work.</span>
              </h1>
              <p className="home-enter home-enter-copy mx-auto mt-5 max-w-md lg:ml-0 text-pretty text-base leading-6 sm:mt-6 sm:text-lg sm:leading-7 text-white/70">
                Build a free page for your links, photos and social profiles. Publish on Linkeh
                today and connect your own domain when you’re ready.
              </p>
              <div id="start" className="home-enter home-enter-action scroll-mt-36">
                <HomeHeroAction />
              </div>
            </div>
            <HomeExample />
          </div>
        </HomeHero>
        <HomeFeatures />
        <footer className="border-t border-white/10 bg-canvas px-6 py-8">
          <div className="mx-auto flex max-w-6xl flex-col gap-5 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <div>
              <a href="/" className="font-semibold tracking-[-.04em] text-ink">
                linkeh.
              </a>
              <span className="ml-3">A little space for everything you are.</span>
            </div>
            <nav
              aria-label="Footer navigation"
              className="flex flex-wrap gap-x-6 gap-y-1 [&>a]:inline-flex [&>a]:min-h-11 [&>a]:items-center"
            >
              <a href="/about" className="hover:text-ink">
                About
              </a>
              <a href="/contact" className="hover:text-ink">
                Contact
              </a>
              {privacyDetails() && (
                <a href="/privacy" className="hover:text-ink">
                  Privacy
                </a>
              )}
              <HomeFooterActions />
            </nav>
          </div>
        </footer>
      </main>
    </HomeSessionProvider>
  );
}
