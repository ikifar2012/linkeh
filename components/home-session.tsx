"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { HomeAddress } from "@/components/home-address";
import { BrandMark } from "@/components/brand-mark";

type HomePage = { name: string; avatar: string | null; url: string; published: boolean };

const HomeSession = createContext<{
  signedIn: boolean;
  loading: boolean;
  dashboardUrl: string;
  page: HomePage | null;
}>({
  signedIn: false,
  loading: true,
  dashboardUrl: "/dashboard",
  page: null,
});

export function HomeSessionProvider({ appUrl, children }: { appUrl: string; children: ReactNode }) {
  const [signedIn, setSignedIn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState<HomePage | null>(null);
  const dashboardUrl = new URL("/dashboard", appUrl).toString();
  useEffect(() => {
    const controller = new AbortController();
    const fallback = window.setTimeout(() => setLoading(false), 3000);
    fetch(new URL("/api/home-session", appUrl), {
      credentials: "include",
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) =>
        response.ok
          ? ((await response.json()) as { signedIn?: boolean; page?: HomePage | null })
          : null,
      )
      .then((data) => {
        setSignedIn(data?.signedIn === true);
        if (
          data?.signedIn === true &&
          data.page &&
          typeof data.page.name === "string" &&
          typeof data.page.url === "string"
        ) {
          setPage(data.page);
        }
      })
      .catch(() => {})
      .finally(() => {
        window.clearTimeout(fallback);
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => {
      controller.abort();
      window.clearTimeout(fallback);
    };
  }, [appUrl]);
  return (
    <HomeSession.Provider value={{ signedIn, loading, dashboardUrl, page }}>
      {children}
    </HomeSession.Provider>
  );
}

export function HomeBrand() {
  const { page } = useContext(HomeSession);
  if (!page)
    return (
      <a
        href="/"
        className="home-logo inline-flex min-w-0 items-center gap-2 text-2xl font-semibold tracking-[-.07em]"
      >
        <BrandMark />
        <span>
          linkeh<span className="home-logo-dot text-accent">.</span>
        </span>
      </a>
    );
  return (
    <a
      href={page.url}
      className="inline-flex min-w-0 items-center gap-2.5 rounded-full text-ink"
      aria-label={`${page.published ? "View" : "Edit"} ${page.name}`}
    >
      {page.avatar ? (
        <img src={page.avatar} alt="" className="size-9 shrink-0 rounded-full object-cover" />
      ) : (
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/15 text-sm font-semibold">
          {Array.from(page.name.trim())[0]?.toUpperCase() || "L"}
        </span>
      )}
      <span className="min-w-0">
        <span className="block max-w-[11rem] truncate text-sm font-semibold sm:max-w-[16rem]">
          {page.name}
        </span>
        <span className="block text-xs text-muted-foreground">
          {page.published ? "View your page" : "Edit your draft"}
        </span>
      </span>
    </a>
  );
}

export function HomeNavAction() {
  const { signedIn, loading, dashboardUrl } = useContext(HomeSession);
  if (loading)
    return (
      <>
        <span aria-hidden="true" className="h-10 w-24 rounded-full bg-white/10" />
        <noscript>
          <a href="/login">Log in</a>
        </noscript>
      </>
    );
  return (
    <a
      href={signedIn ? dashboardUrl : "/login"}
      className="home-nav-button rounded-full bg-white px-5 py-2.5 text-sm font-medium text-black"
    >
      {signedIn ? "Dashboard" : "Log in"}
    </a>
  );
}

export function HomeHeroAction() {
  const { signedIn, loading, dashboardUrl } = useContext(HomeSession);
  if (loading)
    return (
      <div className="mt-12 min-h-48" role="status">
        <span className="sr-only">Loading your account</span>
        <noscript>
          <a
            href="/signup"
            className="home-address-button inline-flex rounded-full bg-accent px-7 py-3.5 text-sm font-semibold text-accent-contrast"
          >
            Get started
          </a>
        </noscript>
      </div>
    );
  if (!signedIn)
    return (
      <>
        <HomeAddress />
        <p className="mt-4 text-xs text-muted-foreground">Free to start · No code needed</p>
        <p className="mt-3 text-sm text-muted-foreground">
          Your own domain, too. Setup is assisted.
        </p>
      </>
    );
  return (
    <div className="mt-12">
      <p className="text-sm text-muted-foreground">Your pages are ready when you are.</p>
      <a
        href={dashboardUrl}
        className="home-address-button mt-5 inline-flex items-center justify-center rounded-full bg-accent px-7 py-3.5 text-sm font-semibold text-accent-contrast"
      >
        Open your dashboard
      </a>
    </div>
  );
}

export function HomeFooterActions() {
  const { signedIn, loading, dashboardUrl } = useContext(HomeSession);
  if (loading) return null;
  return signedIn ? (
    <a href={dashboardUrl} className="hover:text-ink">
      Dashboard
    </a>
  ) : (
    <>
      <a href="/login" className="hover:text-ink">
        Log in
      </a>
      <a href="/signup" className="hover:text-ink">
        Get started
      </a>
    </>
  );
}
