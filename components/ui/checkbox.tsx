"use client";

import { Checkbox as BaseCheckbox } from "@base-ui/react/checkbox";
import type { ComponentProps } from "react";
import Check from "lucide-react/icons/check";
import Minus from "lucide-react/icons/minus";

export function Checkbox({
  className = "",
  indeterminate,
  ...props
}: Omit<ComponentProps<typeof BaseCheckbox.Root>, "className"> & { className?: string }) {
  return (
    <BaseCheckbox.Root
      indeterminate={indeterminate}
      className={`grid size-5 shrink-0 cursor-pointer place-items-center rounded-md border border-line bg-canvas text-accent-contrast outline-offset-3 data-checked:border-accent data-checked:bg-accent data-indeterminate:border-accent data-indeterminate:bg-accent data-disabled:cursor-not-allowed data-disabled:opacity-40 ${className}`}
      {...props}
    >
      <BaseCheckbox.Indicator>
        {indeterminate ? <Minus size={13} /> : <Check size={13} strokeWidth={2.5} />}
      </BaseCheckbox.Indicator>
    </BaseCheckbox.Root>
  );
}
