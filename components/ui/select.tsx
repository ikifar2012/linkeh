"use client";

import type { ReactNode } from "react";
import { Select } from "@base-ui/react/select";
import Check from "lucide-react/icons/check";
import ChevronDown from "lucide-react/icons/chevron-down";

export function SelectField({
  value,
  onValueChange,
  options,
  disabled,
  "aria-label": ariaLabel,
}: {
  value: string;
  onValueChange: (value: string) => void;
  options: Array<{ value: string; label: string; icon?: ReactNode; description?: string }>;
  disabled?: boolean;
  "aria-label"?: string;
}) {
  return (
    <Select.Root
      value={value}
      onValueChange={(next) => {
        if (next !== null) onValueChange(next);
      }}
      items={options}
      disabled={disabled}
    >
      <Select.Trigger
        aria-label={ariaLabel}
        className="flex min-h-11 w-full min-w-0 items-center justify-between gap-3 rounded-lg border border-line bg-surface px-3 text-left text-sm text-ink disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Select.Value className="flex min-w-0 items-center gap-2.5">
          {(selected) => {
            const option = options.find((item) => item.value === selected);
            return (
              <>
                {option?.icon && (
                  <span aria-hidden="true" className="shrink-0">
                    {option.icon}
                  </span>
                )}
                <span className="truncate">{option?.label}</span>
              </>
            );
          }}
        </Select.Value>
        <Select.Icon>
          <ChevronDown size={15} aria-hidden="true" />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner
          sideOffset={5}
          alignItemWithTrigger={false}
          className="z-50 max-w-[calc(100vw-2rem)]"
        >
          <Select.Popup className="max-h-[min(18rem,var(--available-height))] w-[var(--anchor-width)] max-w-[calc(100vw-2rem)] overflow-y-auto overscroll-contain rounded-xl border border-line bg-surface p-1.5 text-sm text-ink shadow-xl outline-none">
            <Select.List>
              {options.map((option) => (
                <Select.Item
                  key={option.value}
                  value={option.value}
                  className="relative flex min-h-11 cursor-default items-center gap-2.5 rounded-md py-2 pr-9 pl-3 outline-none data-highlighted:bg-surface-raised"
                >
                  {option.icon && (
                    <span aria-hidden="true" className="shrink-0">
                      {option.icon}
                    </span>
                  )}
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    <Select.ItemText>{option.label}</Select.ItemText>
                    {option.description && (
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {option.description}
                      </span>
                    )}
                  </span>
                  <Select.ItemIndicator className="absolute right-3">
                    <Check size={14} />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}
