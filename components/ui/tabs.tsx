"use client";

import { Tabs as BaseTabs } from "@base-ui/react/tabs";
import type { ComponentProps } from "react";

export const Tabs = BaseTabs.Root;
export function TabsList({
  className = "",
  ...props
}: Omit<ComponentProps<typeof BaseTabs.List>, "className"> & { className?: string }) {
  return (
    <BaseTabs.List
      className={`flex gap-1 rounded-lg bg-surface-raised p-1 ${className}`}
      {...props}
    />
  );
}
export function TabsTrigger({
  className = "",
  ...props
}: Omit<ComponentProps<typeof BaseTabs.Tab>, "className"> & { className?: string }) {
  return (
    <BaseTabs.Tab
      className={`inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md px-3 text-sm text-muted-foreground outline-offset-2 data-active:bg-surface data-active:font-medium data-active:text-ink data-active:shadow-sm disabled:opacity-50 ${className}`}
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
