"use client";

import type { GlassSettings } from "@/lib/profile/theme";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { ColorField } from "@/components/ui/color-field";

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
          { key: "light", label: "Brightness", max: 200, factor: 100, suffix: "%", fallback: 0.8 },
          { key: "rim", label: "Rim light", max: 200, factor: 100, suffix: "%", fallback: 0.8 },
          {
            key: "reflection",
            label: "Reflection",
            max: 200,
            factor: 100,
            suffix: "%",
            fallback: 0.5,
          },
          {
            key: "saturation",
            label: "Backdrop saturation",
            max: 200,
            factor: 100,
            suffix: "%",
            fallback: 1,
          },
          { key: "shadow", label: "Shadow", max: 200, factor: 100, suffix: "%", fallback: 0.25 },
        ] as const
      ).map(({ key, label, max, factor, suffix, ...config }) => (
        <div key={key}>
          <div className="flex justify-between gap-2 text-xs text-muted-foreground">
            <span>{label}</span>
            <span aria-hidden="true">
              {Math.round((value[key] ?? ("fallback" in config ? config.fallback : 0)) * factor)}
              {suffix}
            </span>
          </div>
          <Slider
            label={label}
            value={Math.round(
              (value[key] ?? ("fallback" in config ? config.fallback : 0)) * factor,
            )}
            max={max}
            disabled={disabled}
            onValueChange={(next) => onChange({ ...value, [key]: next / factor })}
          />
        </div>
      ))}
      <div className="flex items-center justify-between gap-4 text-sm">
        <span>Custom glass tint color</span>
        <Switch
          aria-label="Custom glass tint color"
          checked={Boolean(value.tintColor)}
          disabled={disabled}
          onCheckedChange={(checked) => {
            const next = { ...value };
            if (checked) next.tintColor = "#ffffff";
            else delete next.tintColor;
            onChange(next);
          }}
        />
      </div>
      {value.tintColor && (
        <ColorField
          label="Glass tint color"
          value={value.tintColor}
          disabled={disabled}
          onChange={(tintColor) => onChange({ ...value, tintColor })}
        />
      )}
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
