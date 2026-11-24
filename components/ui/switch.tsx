"use client";

import { Switch as BaseSwitch } from "@base-ui/react/switch";
import type { ComponentProps } from "react";

export function Switch({
  className = "",
  ...props
}: Omit<ComponentProps<typeof BaseSwitch.Root>, "className"> & { className?: string }) {
  return (
    <BaseSwitch.Root
      className={`inline-flex h-6 w-10 shrink-0 cursor-pointer items-center rounded-full border border-line bg-surface-raised p-0.5 data-checked:border-accent data-checked:bg-accent data-disabled:cursor-not-allowed data-disabled:opacity-50 ${className}`}
      {...props}
    >
      <BaseSwitch.Thumb className="size-4 rounded-full bg-muted-foreground transition-transform data-checked:translate-x-4 data-checked:bg-accent-contrast" />
    </BaseSwitch.Root>
  );
}
