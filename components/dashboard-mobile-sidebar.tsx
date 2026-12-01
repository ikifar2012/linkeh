"use client";

import Link from "next/link";
import MenuIcon from "lucide-react/icons/menu";
import XIcon from "lucide-react/icons/x";
import { useState } from "react";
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

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            aria-label="Open dashboard sidebar"
            className="size-11 px-0"
          >
            <MenuIcon size={20} aria-hidden="true" />
          </Button>
        }
      />
      <DialogContent className="!fixed !inset-y-0 !left-0 !top-0 !bottom-0 !h-dvh !max-h-none !w-[min(19rem,calc(100vw-2.5rem))] !max-w-none !translate-x-0 !translate-y-0 !overflow-hidden !rounded-none !border-y-0 !border-l-0 !border-r !border-line !p-0 !shadow-2xl">
        <div className="flex h-full flex-col bg-surface text-ink">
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
                  className="size-10 px-0"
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

          <div className="space-y-3 border-b border-line px-4 py-4">
            {pages.length > 0 && (
              <PageSwitcher pages={pages} selectedId={selectedId} action={selectPage} />
            )}
            <Button
              render={<Link href="/dashboard/pages/new" />}
              nativeButton={false}
              variant="secondary"
              onClick={() => setOpen(false)}
              className="w-full justify-start px-3"
            >
              + Create another page
            </Button>
          </div>

          <DashboardNav admin={admin} mobile onNavigate={() => setOpen(false)} />
          <div className="border-t border-line px-5 py-4 text-xs text-muted-foreground">
            Creator studio
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
