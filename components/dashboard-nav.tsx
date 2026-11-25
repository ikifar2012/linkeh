"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  BarChart3,
  Globe,
  LayoutDashboard,
  Link2,
  Palette,
  Link as ShortLinkIcon,
  Settings,
  UserRound,
} from "lucide-react";

const items = [
  ["Overview", "/dashboard", LayoutDashboard],
  ["My profile", "/dashboard/profile#details", UserRound],
  ["Links & blocks", "/dashboard/profile#blocks", Link2],
  ["Appearance", "/dashboard/profile#appearance", Palette],
  ["Short links", "/dashboard/shortlinks", ShortLinkIcon],
  ["Domains", "/dashboard/domains", Globe],
  ["Analytics", "/dashboard/analytics", BarChart3],
  ["Account settings", "/dashboard/settings", Settings],
] as const;

export function DashboardNav() {
  const pathname = usePathname();
  const [hash, setHash] = useState("");
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const syncHash = () => setHash(window.location.hash);
    syncHash();
    window.addEventListener("hashchange", syncHash);
    window.addEventListener("popstate", syncHash);
    return () => {
      window.removeEventListener("hashchange", syncHash);
      window.removeEventListener("popstate", syncHash);
    };
  }, [pathname]);

  useEffect(() => {
    const nav = navRef.current;
    const current = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !current || nav.scrollWidth <= nav.clientWidth) return;
    const bounds = nav.getBoundingClientRect();
    const selected = current.getBoundingClientRect();
    if (selected.left < bounds.left) nav.scrollLeft += selected.left - bounds.left;
    else if (selected.right > bounds.right) nav.scrollLeft += selected.right - bounds.right;
  }, [pathname, hash]);

  return (
    <nav
      ref={navRef}
      aria-label="Dashboard"
      className="flex gap-1 overflow-x-auto overscroll-x-contain px-3 py-2 md:min-h-0 md:flex-1 md:flex-col md:overflow-x-hidden md:overflow-y-auto md:px-3 md:py-4"
    >
      {items.map(([label, href, Icon]) => {
        const [path, fragment] = href.split("#");
        const pathMatches =
          path === "/dashboard"
            ? pathname === path
            : pathname === path || pathname.startsWith(`${path}/`);
        const hashMatches = items.some((item) => {
          const [itemPath, itemFragment] = item[1].split("#");
          return itemPath === path && itemFragment && `#${itemFragment}` === hash;
        });
        const active =
          pathMatches &&
          (fragment ? hash === `#${fragment}` || (fragment === "details" && !hash) : !hashMatches);

        return (
          <Button
            key={href}
            render={<Link href={href} />}
            nativeButton={false}
            variant="ghost"
            onClick={() => setHash(fragment ? `#${fragment}` : "")}
            aria-current={active ? "page" : undefined}
            className={`group !justify-start min-h-11 shrink-0 items-center gap-2 rounded-lg px-3 py-2.5 text-sm whitespace-nowrap transition-colors md:min-w-0 md:gap-2.5 ${fragment ? "md:ml-3 md:border-l md:border-line md:rounded-l-none" : ""} ${href === "/dashboard/settings" ? "md:mt-auto md:pt-3" : ""} ${
              active
                ? "bg-surface-raised font-medium !text-ink"
                : "text-muted-foreground hover:bg-surface-raised hover:text-ink"
            }`}
          >
            <Icon
              aria-hidden="true"
              size={17}
              strokeWidth={active ? 2 : 1.7}
              className="shrink-0"
            />
            <span className="truncate">{label}</span>
          </Button>
        );
      })}
    </nav>
  );
}
