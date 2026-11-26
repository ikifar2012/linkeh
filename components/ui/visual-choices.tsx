"use client";

import type { ReactNode } from "react";
import { RadioGroup } from "@base-ui/react/radio-group";
import { Radio } from "@base-ui/react/radio";
import Check from "lucide-react/icons/check";

export type VisualChoice = {
  value: string;
  label: string;
  preview: ReactNode;
  description?: string;
};

export function VisualChoices({
  value,
  onValueChange,
  options,
  label,
  disabled,
  columns = 3,
}: {
  value: string;
  onValueChange: (value: string) => void;
  options: VisualChoice[];
  label: string;
  disabled?: boolean;
  columns?: 2 | 3 | 4;
}) {
  return (
    <RadioGroup
      value={value}
      onValueChange={onValueChange}
      disabled={disabled}
      aria-label={label}
      className={`grid gap-2 ${columns === 4 ? "grid-cols-2 min-[480px]:grid-cols-4" : columns === 2 ? "grid-cols-2" : "grid-cols-3"}`}
    >
      {options.map((option) => (
        <Radio.Root
          key={option.value}
          value={option.value}
          aria-label={option.label}
          className="relative flex min-w-0 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-line bg-canvas px-2 py-3 text-center text-muted-foreground outline-offset-3 hover:bg-surface-raised data-checked:border-ink data-checked:bg-surface-raised data-checked:text-ink data-disabled:cursor-not-allowed data-disabled:opacity-50"
        >
          <span aria-hidden="true" className="flex h-12 w-full items-center justify-center">
            {option.preview}
          </span>
          <span className="text-xs font-medium leading-4">{option.label}</span>
          {option.description && (
            <span className="text-[11px] leading-4 text-muted-foreground">{option.description}</span>
          )}
          <Radio.Indicator className="absolute top-2 right-2 grid size-4 place-items-center rounded-full bg-ink text-canvas">
            <Check size={11} strokeWidth={2.5} aria-hidden="true" />
          </Radio.Indicator>
        </Radio.Root>
      ))}
    </RadioGroup>
  );
}
