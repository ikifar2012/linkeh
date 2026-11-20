"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BarChart3,
  Globe,
  LayoutDashboard,
  Link2,
  Palette,
  Settings,
  UserRound,
} from "lucide-react";

const items = [
  ["Overview", "/dashboard", LayoutDashboard],
  ["My profile", "/dashboard/profile", UserRound],
  ["Links & blocks", "/dashboard/profile#blocks", Link2],
  ["Appearance", "/dashboard/profile#appearance", Palette],
  ["Domains", "/dashboard/domains", Globe],
  ["Analytics", "/dashboard/analytics", BarChart3],
  ["Account settings", "/dashboard/settings", Settings],
] as const;

export function DashboardNav() {
  const pathname = usePathname();
  const [hash, setHash] = useState("");

  useEffect(() => {
    const syncHash = () => setHash(window.location.hash);
    syncHash();
    window.addEventListener("hashchange", syncHash);
    window.addEventListener("popstate", syncHash);
    return () => {
      window.removeEventListener("hashchange", syncHash);
      window.removeEventListener("popstate", syncHash);
    };
  }, []);

  return (
    <nav
      aria-label="Dashboard"
      className="grid grid-cols-2 gap-1 px-3 pb-4 sm:grid-cols-3 md:block md:flex-1 md:space-y-1 md:px-3 md:py-5"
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
        const active = pathMatches && (fragment ? hash === `#${fragment}` : !hashMatches);

        return (
          <Link
            key={href}
            href={href}
            onClick={() => setHash(fragment ? `#${fragment}` : "")}
            aria-current={active ? "page" : undefined}
            className={`group flex min-h-11 min-w-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm transition-colors md:gap-3 ${
              active
                ? "bg-accent/12 font-medium text-accent"
                : "text-muted hover:bg-surface-raised hover:text-ink"
            }`}
          >
            <Icon
              aria-hidden="true"
              size={18}
              strokeWidth={active ? 2 : 1.7}
              className="shrink-0"
            />
            <span className="truncate">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
