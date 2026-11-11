"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  CreditCard,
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
  ["Appearance", "/dashboard/appearance", Palette],
  ["Domains", "/dashboard/domains", Globe],
  ["Analytics", "/dashboard/analytics", BarChart3],
  ["Billing", "/dashboard/billing", CreditCard],
  ["Account settings", "/dashboard/settings", Settings],
] as const;

export function DashboardNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Dashboard"
      className="flex gap-1 overflow-x-auto px-3 pb-3 md:block md:flex-1 md:space-y-1 md:px-3 md:py-5"
    >
      {items.map(([label, href, Icon]) => {
        const active =
          !href.includes("#") &&
          (href === "/dashboard"
            ? pathname === href
            : pathname === href || pathname.startsWith(`${href}/`));
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${active ? "bg-white/10 font-medium text-ink" : "text-muted hover:bg-surface-raised hover:text-ink"}`}
          >
            <Icon aria-hidden="true" size={18} strokeWidth={1.7} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
