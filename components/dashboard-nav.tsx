"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { LayoutPanelTopIcon } from "@/components/animated-icons/layout-panel-top";
import { UserIcon } from "@/components/animated-icons/user";
import { Link2Icon } from "@/components/animated-icons/link-2";
import { PaletteIcon } from "@/components/animated-icons/palette";
import { LinkIcon } from "@/components/animated-icons/link";
import { EarthIcon } from "@/components/animated-icons/earth";
import { ChartLineIcon } from "@/components/animated-icons/chart-line";
import { WalletIcon } from "@/components/animated-icons/wallet";
import { BotMessageSquareIcon } from "@/components/ui/bot-message-square";
import { SettingsIcon } from "@/components/animated-icons/settings";
import type { ComponentType, HTMLAttributes, RefAttributes } from "react";

type IconHandle = { startAnimation: () => void; stopAnimation: () => void };
type AnimatedIcon = ComponentType<
  HTMLAttributes<HTMLDivElement> & { size?: number } & RefAttributes<IconHandle>
>;

const items = [
  ["Overview", "/dashboard", LayoutPanelTopIcon],
  ["My profile", "/dashboard/profile#details", UserIcon],
  ["Links & blocks", "/dashboard/profile#blocks", Link2Icon],
  ["Appearance", "/dashboard/profile#appearance", PaletteIcon],
  ["Short links", "/dashboard/shortlinks", LinkIcon],
  ["Domains", "/dashboard/domains", EarthIcon],
  ["Analytics", "/dashboard/analytics", ChartLineIcon],
  ["AI agents", "/dashboard/agents", BotMessageSquareIcon],
  ["Billing", "/dashboard/billing", WalletIcon],
  ["Account settings", "/dashboard/settings", SettingsIcon],
] as const;

export function dashboardDestinations(admin: boolean) {
  return admin ? [...items, ["Subscribers", "/dashboard/admin", WalletIcon] as const] : items;
}

function DashboardNavItem({
  label,
  href,
  Icon,
  active,
  sameDocument,
  onNavigate,
}: {
  label: string;
  href: string;
  Icon: AnimatedIcon;
  active: boolean;
  sameDocument: boolean;
  onNavigate?: () => void;
}) {
  const icon = useRef<IconHandle>(null);
  const canAnimate = () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const Anchor = sameDocument ? "a" : Link;
  return (
    <Anchor
      href={href}
      onClick={(event) => {
        if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) onNavigate?.();
      }}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse" && canAnimate()) icon.current?.startAnimation();
      }}
      onPointerLeave={() => icon.current?.stopAnimation()}
      onPointerDown={(event) => {
        if (event.pointerType === "touch" && canAnimate()) icon.current?.startAnimation();
      }}
      onPointerUp={(event) => {
        if (event.pointerType === "touch") icon.current?.stopAnimation();
      }}
      onPointerCancel={() => icon.current?.stopAnimation()}
      aria-current={active ? "page" : undefined}
      className="studio-nav-link"
    >
      <Icon ref={icon} size={18} aria-hidden="true" className="inline-flex shrink-0" />
      <span className="truncate">{label}</span>
    </Anchor>
  );
}

export function DashboardNav({
  admin = false,
  onNavigate,
}: {
  admin?: boolean;
  onNavigate?: () => void;
}) {
  const navItems = dashboardDestinations(admin);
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
    if (!nav || !current || nav.scrollHeight <= nav.clientHeight) return;
    const bounds = nav.getBoundingClientRect();
    const selected = current.getBoundingClientRect();
    if (selected.top < bounds.top + 8) nav.scrollTop += selected.top - bounds.top - 8;
    else if (selected.bottom > bounds.bottom - 8)
      nav.scrollTop += selected.bottom - bounds.bottom + 8;
  }, [pathname, hash]);

  const profileSection = hash === "#blocks" || hash === "#appearance" ? hash.slice(1) : "details";
  return (
    <nav
      ref={navRef}
      aria-label="Dashboard"
      className="flex min-h-0 flex-1 flex-col gap-1 overflow-x-hidden overflow-y-auto overscroll-contain px-3 py-3 [scrollbar-width:thin]"
    >
      {navItems.map(([label, href, Icon]) => {
        const [path, fragment] = href.split("#");
        const pathMatches =
          path === "/dashboard"
            ? pathname === path
            : pathname === path || pathname.startsWith(`${path}/`);
        const active = pathMatches && (!fragment || fragment === profileSection);
        const heading =
          href === "/dashboard/profile#details"
            ? "Your page"
            : href === "/dashboard/shortlinks"
              ? "Tools"
              : href === "/dashboard/billing"
                ? "Account"
                : null;
        return (
          <div key={href} className={href === "/dashboard/billing" ? "mt-auto" : undefined}>
            {heading && (
              <p className="px-3 pt-4 pb-1.5 text-xs font-medium text-muted-foreground">
                {heading}
              </p>
            )}
            <DashboardNavItem
              label={label}
              href={href}
              Icon={Icon}
              active={active}
              sameDocument={Boolean(fragment) && pathname === path}
              onNavigate={onNavigate}
            />
          </div>
        );
      })}
    </nav>
  );
}
