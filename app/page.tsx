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
          <div className="home-nav mx-auto flex w-full max-w-6xl items-center justify-between rounded-full border border-white/15 gap-2 px-3 py-2.5 sm:px-6">
            <HomeBrand />
            <nav aria-label="Main navigation" className="flex items-center shrink-0 gap-1 sm:gap-6">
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
          <div className="mx-auto grid w-full max-w-6xl items-center gap-14 lg:grid-cols-[1fr_1.25fr] lg:gap-20">
            <div className="mx-auto w-full min-w-0 max-w-lg text-center lg:mr-0">
              <h1 className="home-enter home-enter-heading text-[clamp(2.75rem,12vw,5.5rem)] font-semibold leading-[1.02] tracking-[-.065em]">
                A little link.
                <br />A lot of you.
              </h1>
              <p className="home-enter home-enter-copy mx-auto mt-5 max-w-md text-pretty text-base leading-6 sm:mt-6 sm:text-lg sm:leading-7 text-white/70">
                Put your links, photos, and writing on one page. Pick your colors and fonts, connect
                your own domain, and see what people click.
              </p>
              <div className="home-enter home-enter-action">
                <HomeHeroAction />
              </div>
            </div>
            <aside
              aria-label="Example Linkeh profile"
              className="home-enter mx-auto w-full max-w-[26rem] rounded-[2.5rem] border border-white/20 bg-white/5 p-2 shadow-2xl lg:order-first"
            >
              <div className="overflow-hidden rounded-[2rem] border border-white/10 bg-black text-center">
                <a
                  href="https://mstep.link/"
                  className="block border-b border-white/10 bg-white/5 py-4 text-sm font-medium hover:bg-white/10"
                >
                  mstep.link <span aria-hidden="true">↗</span>
                </a>
                <iframe
                  src="https://mstep.link/?preview=home"
                  title="Live preview of mstep.link"
                  loading="lazy"
                  sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
                  className="block h-[clamp(32rem,72svh,46rem)] w-full border-0"
                />
              </div>
            </aside>
          </div>
        </HomeHero>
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
