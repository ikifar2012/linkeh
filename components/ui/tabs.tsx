"use client";

import { Tabs as BaseTabs } from "@base-ui/react/tabs";
import type { ComponentProps } from "react";

export const Tabs = BaseTabs.Root;
export function TabsList({
  children,
  className = "",
  ...props
}: Omit<ComponentProps<typeof BaseTabs.List>, "className"> & { className?: string }) {
  return (
    <BaseTabs.List
      className={`studio-tabs relative isolate flex gap-1 rounded-xl border border-line bg-surface-raised p-1 ${className}`}
      {...props}
    >
      {children}
      <BaseTabs.Indicator className="studio-indicator" />
    </BaseTabs.List>
  );
}
export function TabsTrigger({
  className = "",
  ...props
}: Omit<ComponentProps<typeof BaseTabs.Tab>, "className"> & { className?: string }) {
  return (
    <BaseTabs.Tab
      className={`studio-tab relative z-10 inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium whitespace-nowrap disabled:opacity-50 ${className}`}
      {...props}
    />
  );
}
export function TabsContent({
  className = "",
  ...props
}: Omit<ComponentProps<typeof BaseTabs.Panel>, "className"> & { className?: string }) {
  return (
    <BaseTabs.Panel className={`outline-offset-4 data-hidden:hidden ${className}`} {...props} />
  );
}
