"use client";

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
  return (
    <label className="grid min-w-0 gap-2 text-xs font-medium text-muted-foreground">
      {label}
      <span className="relative flex min-h-12 cursor-pointer items-center gap-2 rounded-lg border border-line bg-canvas px-2.5 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink">
        <span
          aria-hidden="true"
          className="size-6 shrink-0 rounded-md border border-white/20"
          style={{ background: value }}
        />
        <span className="truncate text-[11px] font-normal tabular-nums text-ink">
          {value.toUpperCase()}
        </span>
        <input
          type="color"
          aria-label={label}
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          className="absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
        />
      </span>
    </label>
  );
}
