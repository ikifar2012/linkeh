import { basicThemes, sameTheme } from "@/lib/profile/theme";
import type { ProfileDocument } from "@/lib/profile/schema";
import Check from "lucide-react/icons/check";
import { Button } from "@/components/ui/button";

export function ThemePicker({
  theme,
  onChange,
}: {
  theme: ProfileDocument["theme"];
  onChange: (theme: ProfileDocument["theme"]) => void;
}) {
  const selected = basicThemes.find((preset) => sameTheme(theme, preset.theme));
  return (
    <div>
      <div
        className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,6rem),1fr))] gap-2"
        role="group"
        aria-label="Starting looks"
      >
        {basicThemes.map((preset) => (
          <Button
            variant="ghost"
            key={preset.id}
            type="button"
            aria-pressed={sameTheme(theme, preset.theme)}
            onClick={() => onChange({ ...preset.theme })}
            className={`relative min-w-0 !h-auto !flex-col !items-stretch rounded-lg border p-2.5 text-left text-sm transition-colors ${sameTheme(theme, preset.theme) ? "border-ink bg-surface-raised" : "border-line hover:bg-surface-raised"}`}
          >
            <span
              aria-hidden="true"
              className="mb-3 flex h-20 flex-col items-center justify-center gap-1.5 rounded-xl border p-2"
              style={{
                background: preset.theme.background,
                borderColor: `color-mix(in srgb, ${preset.theme.foreground} 18%, ${preset.theme.background})`,
              }}
            >
              <span
                className="block size-5 rounded-full opacity-70"
                style={{ background: preset.theme.foreground }}
              />
              <span
                className="block h-1 w-1/2 rounded-full"
                style={{ background: preset.theme.foreground }}
              />
              <span
                className="block h-3 w-full rounded-md border"
                style={{ borderColor: preset.theme.accent }}
              />
            </span>
            <span className="flex items-center justify-between gap-1">
              <span className="min-w-0 break-words">{preset.name}</span>
              {sameTheme(theme, preset.theme) && (
                <Check className="shrink-0" size={14} aria-hidden="true" />
              )}
            </span>
          </Button>
        ))}
      </div>
      <p className="sr-only" role="status">
        {selected ? `${selected.name} selected.` : "Custom look selected."}
      </p>
    </div>
  );
}
