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
            <nav aria-label="Main navigation" className="flex items-center shrink-0 gap-3 sm:gap-6">
              <a
                href="https://github.com/ikifar2012/linkeh"
                className="text-sm font-medium text-white/75 hover:text-white"
              >
                GitHub
              </a>
              <HomeNavAction />
            </nav>
          </div>
        </header>
        <HomeHero>
          <div className="mx-auto grid w-full max-w-6xl items-center gap-14 lg:grid-cols-[1.25fr_1fr] lg:gap-20">
            <div className="mx-auto w-full min-w-0 max-w-lg text-center lg:mx-0 lg:text-left">
              <h1 className="home-enter home-enter-heading text-[clamp(2.75rem,12vw,5.5rem)] font-semibold leading-[1.02] tracking-[-.065em]">
                A little link.
                <br />A lot of you.
              </h1>
              <p className="home-enter home-enter-copy mx-auto mt-6 max-w-md text-lg leading-7 text-white/70 lg:mx-0">
                Put your links, photos, and writing on one page. Pick your colors and fonts, connect
                your own domain, and see what people click.
              </p>
              <div className="home-enter home-enter-action">
                <HomeHeroAction />
              </div>
            </div>
            <aside
              aria-label="Example Linkeh profile"
              className="home-enter mx-auto w-full max-w-[24rem] rounded-[2.5rem] border border-white/20 bg-white/5 p-2 shadow-2xl"
            >
              <div className="overflow-hidden rounded-[2rem] border border-white/10 bg-black text-center">
                <a
                  href="https://mstep.link/"
                  className="block border-b border-white/10 bg-white/5 py-4 text-sm font-medium hover:bg-white/10"
                >
                  mstep.link <span aria-hidden="true">↗</span>
                </a>
                <div className="home-example px-5 py-10 sm:px-8">
                  <img
                    src="/mstep.jpg"
                    alt=""
                    width="104"
                    height="104"
                    className="mx-auto rounded-full ring-4 ring-white/15"
                  />
                  <h2 className="mt-5 text-2xl font-semibold tracking-tight">Matheson Steplock</h2>
                  <p className="mt-2 text-sm leading-6 text-white/75">
                    Tech • Smart Home • Occasional Comedy
                    <br />
                    Toronto
                  </p>
                  <div className="mt-8 grid gap-3">
                    {[
                      ["Website", "https://mathesonsteplock.ca"],
                      ["GitHub", "https://github.com/ikifar2012/"],
                      ["Ko-fi", "https://ko-fi.com/mathesonsteplock"],
                    ].map(([label, href]) => (
                      <a
                        key={href}
                        href={href}
                        className="rounded-full border border-white/20 bg-white/10 py-3.5 text-sm font-medium hover:bg-white/20"
                      >
                        {label}
                      </a>
                    ))}
                  </div>
                </div>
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
            <nav aria-label="Footer navigation" className="flex flex-wrap gap-6">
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
