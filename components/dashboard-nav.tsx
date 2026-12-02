"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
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

function DashboardNavItem({
  label,
  href,
  Icon,
  active,
  onNavigate,
}: {
  label: string;
  href: string;
  Icon: AnimatedIcon;
  active: boolean;
  onNavigate?: () => void;
}) {
  const icon = useRef<IconHandle>(null);
  const canAnimate = () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return (
    <Button
      render={href.includes("#") ? <a href={href} /> : <Link href={href} />}
      nativeButton={false}
      onClick={onNavigate}
      variant="ghost"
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
      className={`group !justify-start min-h-11 shrink-0 items-center gap-2 rounded-lg px-3 py-2.5 text-sm whitespace-nowrap transition-colors md:min-w-0 md:gap-2.5 ${href.includes("#") ? "md:ml-3 md:border-l md:border-line md:rounded-l-none" : ""} ${href === "/dashboard/settings" ? "md:mt-auto md:pt-3" : ""} ${active ? "bg-surface-raised font-medium !text-ink" : "text-muted-foreground hover:bg-surface-raised hover:text-ink"}`}
    >
      <Icon ref={icon} size={17} aria-hidden="true" className="inline-flex shrink-0" />
      <span className="truncate">{label}</span>
    </Button>
  );
}

export function DashboardNav({
  admin = false,
  mobile = false,
  onNavigate,
}: {
  admin?: boolean;
  mobile?: boolean;
  onNavigate?: () => void;
}) {
  const navItems = admin
    ? [...items, ["Subscribers", "/dashboard/admin", WalletIcon] as const]
    : items;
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
      className={
        mobile
          ? "flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overscroll-contain px-3 py-4"
          : "flex gap-1 overflow-x-auto overscroll-x-contain px-3 py-2 md:min-h-0 md:flex-1 md:flex-col md:overflow-x-hidden md:overflow-y-auto md:px-3 md:py-4"
      }
    >
      {navItems.map(([label, href, Icon]) => {
        const [path, fragment] = href.split("#");
        const pathMatches =
          path === "/dashboard"
            ? pathname === path
            : pathname === path || pathname.startsWith(`${path}/`);
        const hashMatches = navItems.some((item) => {
          const [itemPath, itemFragment] = item[1].split("#");
          return itemPath === path && itemFragment && `#${itemFragment}` === hash;
        });
        const active =
          pathMatches &&
          (fragment
            ? hash === `#${fragment}` || (fragment === "details" && !hashMatches)
            : !hashMatches);

        return (
          <DashboardNavItem
            key={href}
            label={label}
            href={href}
            Icon={Icon}
            active={active}
            onNavigate={onNavigate}
          />
        );
      })}
    </nav>
  );
}
