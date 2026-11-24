"use client";

import { Menu } from "@base-ui/react/menu";
import type { ComponentProps } from "react";

export const DropdownMenu = Menu.Root;
export const DropdownMenuTrigger = Menu.Trigger;
export function DropdownMenuContent({ children }: { children: React.ReactNode }) {
  return (
    <Menu.Portal>
      <Menu.Positioner sideOffset={6} align="end" className="z-50">
        <Menu.Popup className="max-h-[min(20rem,var(--available-height))] max-w-[calc(100vw-2rem)] min-w-48 overflow-y-auto overscroll-contain rounded-xl border border-line bg-surface p-1.5 text-sm text-ink shadow-xl outline-none">
          {children}
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  );
}
export function DropdownMenuItem({
  className = "",
  ...props
}: Omit<ComponentProps<typeof Menu.Item>, "className"> & { className?: string }) {
  return (
    <Menu.Item
      className={`flex min-h-11 cursor-default items-center gap-2 rounded-md px-3 outline-none data-highlighted:bg-surface-raised data-disabled:pointer-events-none data-disabled:opacity-40 ${className}`}
      {...props}
    />
  );
}
export function DropdownMenuSeparator() {
  return <Menu.Separator className="my-1 h-px bg-line" />;
}
