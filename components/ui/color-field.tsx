"use client";

import { useState } from "react";

export function ColorField({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const valid = (text: string) => /^#?[0-9a-f]{6}$/i.test(text);
  return (
    <div className="grid min-w-0 gap-2 text-xs font-medium text-muted-foreground">
      <span>{label}</span>
      <div className="flex min-h-12 min-w-0 items-center rounded-lg border border-line bg-canvas focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink">
        <label className="relative grid size-11 shrink-0 cursor-pointer place-items-center">
          <span
            aria-hidden="true"
            className="size-6 rounded-md border border-white/20"
            style={{ background: value }}
          />
          <input
            type="color"
            aria-label={label}
            value={valid(value) ? "#" + value.replace(/^#/, "") : "#000000"}
            disabled={disabled}
            onChange={(event) => onChange(event.target.value)}
            className="absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
          />
        </label>
        <input
          aria-label={`${label} hex color`}
          aria-invalid={draft !== null && !valid(draft)}
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="none"
          disabled={disabled}
          value={draft ?? value.toUpperCase()}
          className="min-h-11 w-full min-w-0 bg-transparent pr-1 font-mono text-base text-ink outline-none aria-invalid:text-danger sm:text-xs"
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => {
            const next = event.target.value.trim();
            setDraft(next);
            if (valid(next)) onChange("#" + next.replace(/^#/, ""));
          }}
          onBlur={() => setDraft(null)}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === "Escape") {
              event.preventDefault();
              event.stopPropagation();
              event.currentTarget.blur();
            }
          }}
        />
      </div>
      {draft !== null && !valid(draft) && (
        <span className="text-danger">Enter six hex digits, like #2563EB.</span>
      )}
    </div>
  );
}
