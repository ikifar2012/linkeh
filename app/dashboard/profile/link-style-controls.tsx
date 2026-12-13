"use client";

import {
  alignmentChoices,
  blockShapeChoices,
  finishChoices,
} from "@/components/editor-choice-previews";
import { GlassSettingsControls } from "@/components/glass-settings";
import { Button } from "@/components/ui/button";
import { ColorField } from "@/components/ui/color-field";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { VisualChoices } from "@/components/ui/visual-choices";
import type { ProfileDocument } from "@/lib/profile/schema";
import { resolveLinkStyle, type LinkStyle } from "@/lib/profile/theme";

export function LinkStyleControls({
  theme,
  value,
  inherited,
  disabled,
  onChange,
}: {
  theme: ProfileDocument["theme"];
  value: LinkStyle;
  inherited?: LinkStyle;
  disabled: boolean;
  onChange: (style: LinkStyle) => void;
}) {
  const current = resolveLinkStyle(theme, inherited, value);
  const parent = resolveLinkStyle(theme, inherited);
  const source = (key: keyof LinkStyle) => (inherited?.[key] !== undefined ? "Group" : "Page");
  function update<K extends keyof LinkStyle>(key: K, next: LinkStyle[K]) {
    const style = { ...value };
    if (next === undefined) delete style[key];
    else style[key] = next;
    onChange(style);
  }
  function status(key: keyof LinkStyle, label: string) {
    return value[key] === undefined ? (
      <span className="inline-flex min-h-11 items-center text-xs text-muted-foreground">
        {source(key)} default
      </span>
    ) : (
      <button
        type="button"
        disabled={disabled}
        className="min-h-11 text-xs text-ink underline underline-offset-4"
        aria-label={`Reset ${label} to ${source(key).toLowerCase()} default`}
        onClick={() => update(key, undefined)}
      >
        Use {source(key).toLowerCase()} default
      </button>
    );
  }

  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-4">
      <div>
        <h4 className="mb-2 text-sm font-medium">Button finish</h4>
        <VisualChoices
          label="Button finish"
          disabled={disabled}
          value={value.finish ?? ""}
          options={[
            {
              value: "",
              label: `${source("finish")} default`,
              preview: finishChoices.find((option) => option.value === parent.finish)?.preview,
            },
            ...finishChoices,
          ]}
          onValueChange={(next) => update("finish", (next || undefined) as LinkStyle["finish"])}
        />
      </div>
      <div className="grid gap-x-3 grid-cols-[repeat(auto-fit,minmax(min(100%,145px),1fr))]">
        {(
          [
            [
              "background",
              "Background",
              current.background ??
                (current.finish === "solid" ? theme.foreground : theme.background),
            ],
            ["foreground", "Text", current.foreground],
            [
              "accent",
              "Border",
              current.accent ??
                (current.finish === "outline" || current.finish === "raised"
                  ? current.foreground
                  : theme.accent),
            ],
          ] as const
        ).map(([key, label, color]) => (
          <div key={key} className="min-w-0">
            <ColorField
              label={label}
              value={color}
              disabled={disabled}
              onChange={(next) => update(key, next)}
            />
            {status(key, label)}
          </div>
        ))}
      </div>
      <details className="design-option">
        <summary>Shape and alignment</summary>
        <div className="space-y-3 pb-4">
          <VisualChoices
            label="Button shape"
            value={value.radius ?? ""}
            disabled={disabled}
            options={blockShapeChoices(parent.radius ?? theme.buttonStyle).map((option) =>
              option.value ? option : { ...option, label: `${source("radius")} default` },
            )}
            onValueChange={(next) => update("radius", (next || undefined) as LinkStyle["radius"])}
          />
          <VisualChoices
            label="Text alignment"
            columns={4}
            disabled={disabled}
            options={alignmentChoices.map((option) =>
              option.value ? option : { ...option, label: `${source("alignment")} default` },
            )}
            value={value.alignment ?? ""}
            onValueChange={(next) =>
              update("alignment", (next || undefined) as LinkStyle["alignment"])
            }
          />
        </div>
      </details>
      <details className="design-option">
        <summary>Size and icons</summary>
        <div className="space-y-2 pb-4">
          {(
            [
              ["height", "Minimum height", 48, 96],
              ["fontSize", "Title size", 14, 22],
            ] as const
          ).map(([key, label, min, max]) => (
            <div key={key}>
              <div className="flex flex-wrap items-center justify-between gap-x-2 text-sm">
                <span>
                  {label} · {current[key]} px
                </span>
                {status(key, label)}
              </div>
              <Slider
                label={label}
                min={min}
                max={max}
                value={current[key]}
                disabled={disabled}
                onValueChange={(next) => update(key, next)}
              />
            </div>
          ))}
          {(
            [
              ["icons", "Link icon"],
              ["arrows", "Link arrow"],
            ] as const
          ).map(([key, label]) => (
            <div key={key} className="flex flex-wrap items-center justify-between gap-x-2 text-sm">
              <label className="flex min-h-11 items-center gap-3">
                <Switch
                  aria-label={label}
                  disabled={disabled}
                  checked={current[key]}
                  onCheckedChange={(next) => update(key, next)}
                />
                {label}
              </label>
              {status(key, label)}
            </div>
          ))}
        </div>
      </details>
      {current.finish === "glass" && (
        <details className="design-option">
          <summary>Liquid glass</summary>
          <div className="pb-4">
            <div className="flex min-h-11 items-center justify-between text-sm">
              <span>Customize {source("glass").toLowerCase()} glass</span>
              <Switch
                aria-label="Customize glass"
                disabled={disabled}
                checked={Boolean(value.glass)}
                onCheckedChange={(checked) =>
                  update("glass", checked ? { ...parent.glass } : undefined)
                }
              />
            </div>
            {value.glass && (
              <GlassSettingsControls
                value={value.glass}
                disabled={disabled}
                onChange={(glass) => update("glass", glass)}
              />
            )}
          </div>
        </details>
      )}
      <Button
        variant="ghost"
        type="button"
        className="w-full text-xs"
        disabled={disabled || !Object.keys(value).length}
        onClick={() => onChange({})}
      >
        Reset all to {inherited ? "group" : "page"} defaults
      </Button>
    </fieldset>
  );
}
