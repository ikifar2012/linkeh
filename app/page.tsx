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
          <div className="home-nav mx-auto flex w-full max-w-5xl items-center justify-between rounded-full border border-white/15 px-5 py-2.5 sm:px-6">
            <HomeBrand />
            <nav aria-label="Main navigation" className="flex items-center gap-5">
              <HomeNavAction />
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
          <p className="home-enter home-enter-copy relative mt-6 max-w-md text-base leading-7 text-muted-foreground sm:text-lg">
            Bring your links, content, and custom domain together on one page that feels like you.
          </p>
          <div className="home-enter home-enter-action relative w-full max-w-lg">
            <HomeHeroAction />
          </div>
        </HomeHero>
        <section
          className="border-t border-white/10 px-6 py-20 sm:py-28"
          aria-labelledby="home-example-heading"
        >
          <div className="mx-auto grid max-w-5xl items-center gap-12 md:grid-cols-2 md:gap-20">
            <div>
              <h2
                id="home-example-heading"
                className="max-w-md text-3xl font-semibold leading-tight tracking-[-.04em] sm:text-4xl"
              >
                One address for everything you want to share.
              </h2>
              <p className="mt-5 max-w-md text-base leading-7 text-muted-foreground">
                Give people a simple way to find your work, follow along, and discover what matters
                to you.
              </p>
              <ul className="mt-8 space-y-4 text-sm text-ink">
                <li className="border-t border-line pt-4">
                  Arrange links, images, and text your way
                </li>
                <li className="border-t border-line pt-4">
                  Make it yours with colors, fonts, and a custom domain
                </li>
                <li className="border-t border-line pt-4">
                  See how people find and visit your links
                </li>
              </ul>
            </div>
            <div
              className="mx-auto w-full max-w-sm rounded-[2rem] border border-white/15 bg-surface p-6 shadow-2xl sm:p-8"
              aria-label="Example profile"
            >
              <div className="mx-auto grid size-16 place-items-center rounded-full bg-[#c8d9ef] text-xl font-semibold text-[#18304d]">
                M
              </div>
              <p className="mt-4 text-center text-lg font-semibold">Maya Chen</p>
              <p className="mt-1 text-center text-sm text-muted-foreground">
                Designer, maker, curious human.
              </p>
              <div className="mt-7 space-y-2.5 text-center text-sm font-medium" aria-hidden="true">
                <div className="rounded-xl bg-[#dce9fa] px-4 py-3 text-[#18304d]">
                  Explore my work
                </div>
                <div className="rounded-xl border border-white/15 px-4 py-3">
                  Notes from the studio
                </div>
                <div className="rounded-xl border border-white/15 px-4 py-3">Say hello</div>
              </div>
              <p className="mt-6 text-center text-xs text-muted-foreground">
                An example page on Linkeh
              </p>
            </div>
          </div>
        </section>
        <footer className="border-t border-white/10 bg-canvas px-6 py-8">
          <div className="mx-auto flex max-w-6xl flex-col gap-5 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <div>
              <a href="/" className="font-semibold tracking-[-.04em] text-ink">
                linkeh.
              </a>
              <span className="ml-3">A little space for everything you are.</span>
            </div>
            <nav aria-label="Footer navigation" className="flex gap-6">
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
