import { headers } from "next/headers";
import { env } from "cloudflare:workers";
import { marketingUrl } from "@/lib/server/profile/view";

export const metadata = {
  title: "Page not found · Linkeh",
  robots: { index: false, follow: true },
};

export default async function NotFound() {
  const host = (await headers()).get("host");
  const baseDomain = (env as unknown as CloudflareEnv).BASE_DOMAIN;
  const hostname = (host ?? "").toLowerCase().replace(/:\d+$/, "");
  const home = hostname
    ? `${baseDomain === "localhost" ? "http" : "https"}://${host}/`
    : marketingUrl(host, baseDomain);

  return (
    <main className="auth-screen flex min-h-[100svh] flex-col items-center justify-center px-6 py-16 text-center text-ink">
      <a href={home} className="text-2xl font-semibold tracking-[-.06em]">
        linkeh.
      </a>
      <p className="mt-14 text-xs font-medium uppercase tracking-[.2em] text-muted-foreground">
        Page not found
      </p>
      <h1 className="mt-4 max-w-lg text-balance text-4xl font-semibold tracking-[-.05em] sm:text-5xl">
        There’s nothing here yet.
      </h1>
      <p className="mt-5 max-w-sm text-pretty text-sm leading-6 text-muted-foreground sm:text-base">
        This page may have moved or may not be available right now.
      </p>
      <p className="mt-3 max-w-sm text-pretty text-sm leading-6 text-muted-foreground">
        Check the{" "}
        <a className="underline" href="/sitemap.xml">
          sitemap
        </a>{" "}
        or the{" "}
        <a className="underline" href="/llms.txt">
          agent guide
        </a>{" "}
        to find public pages.
      </p>
      <a
        href={home}
        className="mt-8 inline-flex min-h-11 items-center rounded-full bg-ink px-6 py-3 text-sm font-medium text-canvas transition-colors hover:bg-accent-hover"
      >
        Explore Linkeh{" "}
        <span aria-hidden="true" className="ml-2">
          ↗
        </span>
      </a>
    </main>
  );
}
