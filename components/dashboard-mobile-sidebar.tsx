"use client";

import Link from "next/link";
import { MenuIcon, type MenuIconHandle } from "@/components/ui/menu";
import { XIcon } from "@/components/ui/x";
import { useState, useEffect, useRef } from "react";
import { BrandMark } from "@/components/brand-mark";
import { DashboardNav } from "@/components/dashboard-nav";
import { PageSwitcher } from "@/components/page-switcher";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type PageOption = { id: string; username: string };

export function DashboardMobileSidebar({
  admin,
  pages,
  selectedId,
  selectPage,
}: {
  admin: boolean;
  pages: PageOption[];
  selectedId: string;
  selectPage: (form: FormData) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);

  const menu = useRef<MenuIconHandle>(null);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 48rem)");
    const closeOnDesktop = () => {
      if (desktop.matches) setOpen(false);
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);
  useEffect(() => {
    setOpen(false);
  }, [selectedId]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            aria-label="Open dashboard sidebar"
            className="size-11 !px-0"
            onPointerDown={() => {
              if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
                menu.current?.startAnimation();
            }}
            onPointerUp={() => menu.current?.stopAnimation()}
            onPointerCancel={() => menu.current?.stopAnimation()}
            onPointerLeave={() => menu.current?.stopAnimation()}
          >
            <MenuIcon ref={menu} size={20} aria-hidden="true" />
          </Button>
        }
      />
      <DialogContent variant="sidebar">
        <div className="flex h-full min-h-0 flex-col bg-surface text-ink">
          <div className="flex min-h-16 items-center justify-between border-b border-line px-5">
            <Link
              href="/dashboard"
              onClick={() => setOpen(false)}
              className="inline-flex items-center gap-2 rounded-sm text-lg font-semibold tracking-[-.06em] focus-visible:outline-offset-4"
            >
              <BrandMark />
              <span>
                linkeh<span className="text-accent">.</span>
              </span>
            </Link>
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="ghost"
                  aria-label="Close dashboard sidebar"
                  className="size-11 !px-0"
                >
                  <XIcon size={19} aria-hidden="true" />
                </Button>
              }
            />
            <DialogTitle className="sr-only">Creator studio navigation</DialogTitle>
            <DialogDescription className="sr-only">
              Switch pages or open a section of your creator studio.
            </DialogDescription>
          </div>

          <div className="space-y-1 border-b border-line p-3">
            {pages.length > 0 && (
              <PageSwitcher pages={pages} selectedId={selectedId} action={selectPage} />
            )}
            <Button
              render={<Link href="/dashboard/pages/new" />}
              nativeButton={false}
              variant="ghost"
              onClick={() => setOpen(false)}
              className="w-full !justify-start !px-3"
            >
              + Create another page
            </Button>
          </div>

          <DashboardNav admin={admin} onNavigate={() => setOpen(false)} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
