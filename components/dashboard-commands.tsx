"use client";

import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { Command } from "cmdk";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { dashboardDestinations } from "@/components/dashboard-nav";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { SettingsIcon } from "@/components/animated-icons/settings";
import { SearchIcon } from "@/components/ui/search";
import { LayoutPanelTopIcon } from "@/components/animated-icons/layout-panel-top";

const PaletteHandle = createContext<BaseDialog.Handle<unknown> | undefined>(undefined);

export function CommandTrigger({ compact = false }: { compact?: boolean }) {
  const [shortcut, setShortcut] = useState("⌘K");
  useEffect(() => {
    if (!/Mac|iPhone|iPad/.test(navigator.platform)) setShortcut("Ctrl K");
  }, []);
  return (
    <DialogTrigger
      handle={useContext(PaletteHandle)}
      aria-label="Search dashboard"
      aria-keyshortcuts="Meta+k Control+k"
      className={
        compact
          ? "ml-auto grid size-11 place-items-center rounded-lg hover:bg-surface-raised"
          : "mx-3 mt-3 flex min-h-11 items-center gap-2.5 rounded-xl border border-line bg-surface-raised px-3 text-sm text-muted-foreground transition-colors hover:text-ink"
      }
    >
      <SearchIcon size={compact ? 19 : 17} aria-hidden="true" />
      {!compact && (
        <>
          Search
          <kbd className="ml-auto rounded-md border border-line bg-surface px-1.5 py-0.5 font-sans text-xs">
            {shortcut}
          </kbd>
        </>
      )}
    </DialogTrigger>
  );
}

export function DashboardCommands({ admin, children }: { admin: boolean; children: ReactNode }) {
  const [handle] = useState(() => BaseDialog.createHandle());
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const pathname = usePathname();
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.altKey ||
        event.shiftKey ||
        !(event.metaKey || event.ctrlKey) ||
        event.key.toLowerCase() !== "k"
      )
        return;
      if (!open && document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      event.preventDefault();
      if (!event.repeat) setOpen(!open);
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [open]);
  return (
    <PaletteHandle.Provider value={handle}>
      {children}
      <Dialog handle={handle} open={open} onOpenChange={setOpen}>
        <DialogContent
          initialFocus={input}
          className="max-w-xl !top-[min(15dvh,7rem)] !translate-y-0 !max-h-[80dvh]"
        >
          <DialogTitle className="sr-only">Search dashboard</DialogTitle>
          <Command
            loop
            label="Dashboard commands"
            className="flex min-h-0 flex-col"
            onKeyDownCapture={(event) => {
              // Use the same anchor click as pointer selection, including draft protection.
              if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
              const selected = event.currentTarget.querySelector<HTMLAnchorElement>(
                'a[cmdk-item][aria-selected="true"]',
              );
              if (selected && event.target === input.current) {
                event.preventDefault();
                selected.click();
              }
            }}
          >
            <div className="flex shrink-0 items-center gap-3 border-b border-line px-4">
              <SearchIcon size={19} aria-hidden="true" className="text-muted-foreground" />
              <Command.Input
                ref={input}
                placeholder="Search pages and actions…"
                className="h-14 min-w-0 flex-1 bg-transparent text-base placeholder:text-muted-foreground focus-visible:!outline-none"
              />
              <DialogClose
                className="min-h-11 px-2 text-xs text-muted-foreground hover:text-ink"
                aria-label="Close search"
              >
                Esc
              </DialogClose>
            </div>
            <Command.List className="max-h-[min(24rem,55dvh)] overflow-y-auto overscroll-contain scroll-py-2 p-2">
              <Command.Empty className="p-8 text-center text-sm text-muted-foreground">
                No matching pages or actions.
              </Command.Empty>
              {[
                ...dashboardDestinations(admin),
                ["Manage passkeys", "/dashboard/settings#passkeys", SettingsIcon] as const,
                ["Signed-in devices", "/dashboard/settings#sessions", SettingsIcon] as const,
                ["Privacy and tracking", "/dashboard/settings#privacy", SettingsIcon] as const,
                ["Manage agent tokens", "/dashboard/agents#tokens", SettingsIcon] as const,
                ["Connect a domain", "/dashboard/domains/connect", LayoutPanelTopIcon] as const,
                ["Create another page", "/dashboard/pages/new", LayoutPanelTopIcon] as const,
              ].map(([label, href, Icon]) => {
                const Anchor = href.startsWith(pathname + "#") ? "a" : Link;
                return (
                  <Command.Item
                    asChild
                    key={href}
                    value={label}
                    keywords={[
                      href.split("/").at(-1)!,
                      ...(label === "Design"
                        ? ["appearance", "theme"]
                        : label === "Links & content"
                          ? ["blocks"]
                          : []),
                    ]}
                  >
                    <Anchor
                      tabIndex={-1}
                      href={href}
                      onClick={() => setOpen(false)}
                      className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm text-muted-foreground aria-selected:bg-surface-raised aria-selected:text-ink"
                    >
                      <Icon size={18} aria-hidden="true" className="pointer-events-none shrink-0" />
                      {label}
                    </Anchor>
                  </Command.Item>
                );
              })}
            </Command.List>
          </Command>
        </DialogContent>
      </Dialog>
    </PaletteHandle.Provider>
  );
}
