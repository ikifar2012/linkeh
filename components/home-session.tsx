"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { HomeAddress } from "@/components/home-address";

const HomeSession = createContext<{ signedIn: boolean; dashboardUrl: string }>({
  signedIn: false,
  dashboardUrl: "/dashboard",
});

export function HomeSessionProvider({ appUrl, children }: { appUrl: string; children: ReactNode }) {
  const [signedIn, setSignedIn] = useState(false);
  const dashboardUrl = new URL("/dashboard", appUrl).toString();
  useEffect(() => {
    const controller = new AbortController();
    fetch(new URL("/api/home-session", appUrl), {
      credentials: "include",
      cache: "no-store",
      signal: controller.signal,
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) =>
        setSignedIn(
          typeof data === "object" && data !== null && "signedIn" in data && data.signedIn === true,
        ),
      )
      .catch(() => {});
    return () => controller.abort();
  }, [appUrl]);
  return <HomeSession.Provider value={{ signedIn, dashboardUrl }}>{children}</HomeSession.Provider>;
}

export function HomeNavAction() {
  const { signedIn, dashboardUrl } = useContext(HomeSession);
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
  const { signedIn, dashboardUrl } = useContext(HomeSession);
  if (!signedIn)
    return (
      <>
        <HomeAddress />
        <p className="mt-4 text-xs text-muted-foreground">Free to start · No code needed</p>
        <p className="mt-3 text-sm text-muted-foreground">Your own domain, too. Setup is assisted.</p>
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
  const { signedIn, dashboardUrl } = useContext(HomeSession);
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
