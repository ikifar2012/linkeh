"use client";

import type { GlassSettings } from "@/lib/profile/theme";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";

export function GlassSettingsControls({
  value,
  onChange,
  disabled = false,
}: {
  value: GlassSettings;
  onChange: (value: GlassSettings) => void;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-3">
      {(
        [
          { key: "tint", label: "Tint", max: 100, factor: 100, suffix: "%" },
          { key: "blur", label: "Frost", max: 10, factor: 1, suffix: " px" },
          { key: "refraction", label: "Refraction", max: 100, factor: 100, suffix: "%" },
        ] as const
      ).map(({ key, label, max, factor, suffix }) => (
        <div key={key}>
          <div className="flex justify-between gap-2 text-xs text-muted-foreground">
            <span>{label}</span>
            <span aria-hidden="true">
              {Math.round(value[key] * factor)}
              {suffix}
            </span>
          </div>
          <Slider
            label={label}
            value={Math.round(value[key] * factor)}
            max={max}
            disabled={disabled}
            onValueChange={(next) => onChange({ ...value, [key]: next / factor })}
          />
        </div>
      ))}
      <div className="flex items-center justify-between gap-4 text-sm">
        <span>Respond to hover and press</span>
        <Switch
          aria-label="Respond to hover and press"
          checked={value.swell}
          disabled={disabled}
          onCheckedChange={(checked) => onChange({ ...value, swell: checked })}
        />
      </div>
    </div>
  );
}
