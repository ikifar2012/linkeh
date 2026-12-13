"use client";
import type { Dispatch, SetStateAction } from "react";
import type { ProfileDocument } from "@/lib/profile/schema";
import { Button } from "@/components/ui/button";
import {
  resolveLinkStyle,
  sameTheme,
  resolveGlassSettings,
  hasLightBackground,
} from "@/lib/profile/theme";
import { GlassSettingsControls } from "@/components/glass-settings";
import { GoogleFontPicker } from "@/components/google-font-picker";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { VisualChoices } from "@/components/ui/visual-choices";
import { ColorField } from "@/components/ui/color-field";
import {
  alignmentChoices,
  finishChoices,
  pageShapeChoices,
  fontChoices,
} from "@/components/editor-choice-previews";
import { ThemePicker } from "@/components/theme-picker";

export default function DesignPanel({
  document,
  setDocument,
  previousTheme,
  setPreviousTheme,
  busy,
  advancedCustomization,
}: {
  document: ProfileDocument;
  setDocument: Dispatch<SetStateAction<ProfileDocument>>;
  previousTheme: ProfileDocument["theme"] | null;
  setPreviousTheme: Dispatch<SetStateAction<ProfileDocument["theme"] | null>>;
  busy: boolean;
  advancedCustomization: boolean;
}) {
  type Buttons = NonNullable<ProfileDocument["theme"]["buttons"]>;
  const buttons = document.theme.buttons ?? {};
  const resolved = resolveLinkStyle(document.theme);
  function resetButtons(...keys: (keyof Buttons)[]) {
    setDocument((current) => {
      const next = { ...current.theme.buttons };
      for (const key of keys) delete next[key];
      return {
        ...current,
        theme: { ...current.theme, buttons: Object.keys(next).length ? next : undefined },
      };
    });
  }
  function updateButtons(change: Buttons) {
    setDocument((current) => ({
      ...current,
      theme: { ...current.theme, buttons: { ...current.theme.buttons, ...change } },
    }));
  }
  return (
    <>
      <h2 className="text-lg font-semibold tracking-tight">Themes</h2>

      <fieldset disabled={busy} className="min-w-0 border-0 p-0">
        <div className="mt-4">
          <ThemePicker
            theme={document.theme}
            onChange={(theme) => {
              if (sameTheme(theme, document.theme)) return;
              setPreviousTheme(document.theme);
              setDocument((current) => ({
                ...current,
                theme: {
                  ...theme,
                  buttons: current.theme.buttons,
                  glass: current.theme.glass,
                  ambient: current.theme.ambient,
                },
              }));
            }}
          />
        </div>
        {previousTheme && (
          <div
            className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-surface-raised px-4 py-3 text-sm text-muted-foreground"
            role="status"
          >
            <span>Look changed.</span>
            <Button
              variant="ghost"
              type="button"
              className="text-ink"
              onClick={() => {
                setDocument((current) => ({ ...current, theme: previousTheme }));
                setPreviousTheme(null);
              }}
            >
              Restore previous look
            </Button>
          </div>
        )}
        <div className="mt-6 border-t border-line pt-5">
          <h3 className="text-sm font-medium">Customize your look</h3>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            {advancedCustomization
              ? "Fine-tune colors, typography, and link shapes."
              : "Save your page to unlock custom colors, typography, and link shapes."}
          </p>
        </div>
        <div className="mt-4 grid gap-3 grid-cols-[repeat(auto-fit,minmax(min(100%,145px),1fr))]">
          {(
            [
              ["background", "Background"],
              ["foreground", "Text"],
              ["accent", "Accent"],
            ] as const
          ).map(([key, label]) => (
            <ColorField
              key={key}
              label={label}
              value={document.theme[key]}
              disabled={!advancedCustomization}
              onChange={(color) =>
                setDocument((current) => ({
                  ...current,
                  theme: { ...current.theme, [key]: color },
                }))
              }
            />
          ))}
        </div>
        <details className="design-option">
          <summary>Background glow</summary>
          <div className="space-y-3 pb-5">
            <div>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Adjust the glow made from your profile image.
                {!document.profile.avatar && " Add an image to see these settings."}
              </p>
            </div>
            {(
              [
                {
                  key: "opacity",
                  label: "Image strength",
                  max: 100,
                  factor: 100,
                  suffix: "%",
                  fallback: hasLightBackground(document.theme.background) ? 0.25 : 0.08,
                },
                {
                  key: "blur",
                  label: "Image blur",
                  max: 200,
                  factor: 1,
                  suffix: " px",
                  fallback: 160,
                },
                {
                  key: "tint",
                  label: "Background tint",
                  max: 100,
                  factor: 100,
                  suffix: "%",
                  fallback: hasLightBackground(document.theme.background) ? 0.76 : 0.36,
                },
              ] as const
            ).map(({ key, label, max, factor, suffix, fallback }) => (
              <div key={key}>
                <div className="flex justify-between gap-2 text-xs text-muted-foreground">
                  <span>{label}</span>
                  <span aria-hidden="true">
                    {Math.round((document.theme.ambient?.[key] ?? fallback) * factor)}
                    {suffix}
                  </span>
                </div>
                <Slider
                  label={label}
                  max={max}
                  value={Math.round((document.theme.ambient?.[key] ?? fallback) * factor)}
                  disabled={!advancedCustomization}
                  onValueChange={(next) =>
                    setDocument((current) => ({
                      ...current,
                      theme: {
                        ...current.theme,
                        ambient: { ...current.theme.ambient, [key]: next / factor },
                      },
                    }))
                  }
                />
              </div>
            ))}
            <ColorField
              label="Background tint color"
              value={document.theme.ambient?.color ?? document.theme.background}
              disabled={!advancedCustomization}
              onChange={(color) =>
                setDocument((current) => ({
                  ...current,
                  theme: { ...current.theme, ambient: { ...current.theme.ambient, color } },
                }))
              }
            />
            <Button
              type="button"
              variant="ghost"
              className="text-xs text-muted-foreground"
              disabled={!advancedCustomization || !document.theme.ambient}
              onClick={() =>
                setDocument((current) => {
                  const theme = { ...current.theme };
                  delete theme.ambient;
                  return { ...current, theme };
                })
              }
            >
              Reset background glow
            </Button>
          </div>
        </details>
        <details className="design-option">
          <summary>Button style</summary>
          <div className="space-y-3 pb-5">
            <VisualChoices
              label="Button finish"
              options={finishChoices}
              value={buttons.finish ?? "glass"}
              disabled={!advancedCustomization}
              onValueChange={(finish) => updateButtons({ finish: finish as Buttons["finish"] })}
            />
            <p className="text-xs leading-5 text-muted-foreground">
              Groups inherit these settings. Individual links can override each one.
            </p>
            <div className="grid gap-x-3 sm:grid-cols-2">
              {(
                [
                  [
                    "background",
                    "Button background",
                    resolved.finish === "solid"
                      ? document.theme.foreground
                      : document.theme.background,
                  ],
                  ["foreground", "Button text", resolved.foreground],
                  ["accent", "Button border", document.theme.accent],
                ] as const
              ).map(([key, label, fallback]) => (
                <div key={key} className="min-w-0">
                  <ColorField
                    label={label}
                    disabled={!advancedCustomization}
                    value={buttons[key] ?? fallback}
                    onChange={(color) => updateButtons({ [key]: color })}
                  />
                  <button
                    type="button"
                    className="min-h-10 text-xs text-accent disabled:text-muted-foreground"
                    disabled={!advancedCustomization || !buttons[key]}
                    aria-label={`Reset ${label} to automatic`}
                    onClick={() => resetButtons(key)}
                  >
                    {buttons[key] ? "Use automatic color" : "Automatic"}
                  </button>
                </div>
              ))}
            </div>
            <h4 className="text-sm font-medium">Text alignment</h4>
            <VisualChoices
              label="Button text alignment"
              options={alignmentChoices.filter((choice) => choice.value)}
              value={buttons.alignment ?? "center"}
              onValueChange={(next) => updateButtons({ alignment: next as Buttons["alignment"] })}
              disabled={!advancedCustomization}
            />
          </div>
        </details>
        <details className="design-option">
          <summary>Size and spacing</summary>
          <div className="space-y-3 pb-5">
            {(
              [
                ["width", "Maximum page width", 360, 800, 576],
                ["height", "Minimum button height", 48, 96, 64],
                ["gap", "Space between blocks", 6, 32, 12],
                ["fontSize", "Button title size", 14, 22, 15],
              ] as const
            ).map(([key, label, min, max, fallback]) => (
              <div key={key}>
                <div className="flex justify-between text-xs">
                  <span>{label}</span>
                  <span className="tabular-nums">{buttons[key] ?? fallback} px</span>
                </div>
                <Slider
                  label={label}
                  min={min}
                  max={max}
                  value={buttons[key] ?? fallback}
                  disabled={!advancedCustomization}
                  onValueChange={(value) => updateButtons({ [key]: value })}
                />
              </div>
            ))}
            {(
              [
                ["icons", "Link icons"],
                ["arrows", "Link arrows"],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex min-h-11 items-center justify-between text-sm">
                {label}
                <Switch
                  aria-label={label}
                  checked={buttons[key] ?? true}
                  disabled={!advancedCustomization}
                  onCheckedChange={(value) => updateButtons({ [key]: value })}
                />
              </label>
            ))}
            <Button
              type="button"
              variant="ghost"
              disabled={
                !advancedCustomization ||
                [
                  buttons.width,
                  buttons.height,
                  buttons.gap,
                  buttons.fontSize,
                  buttons.icons,
                  buttons.arrows,
                ].every((value) => value === undefined)
              }
              onClick={() => resetButtons("width", "height", "gap", "fontSize", "icons", "arrows")}
            >
              Reset size, spacing and icons
            </Button>
          </div>
        </details>
        <details className="design-option">
          <summary>Link shape</summary>
          <div className="space-y-3 pb-5">
            <div>
              <p className="mt-1 text-xs text-muted-foreground">
                Choose how the links on your page are framed.
              </p>
            </div>
            <VisualChoices
              label="Link shape"
              options={pageShapeChoices}
              value={document.theme.buttonStyle}
              disabled={!advancedCustomization}
              onValueChange={(value) =>
                setDocument((current) => ({
                  ...current,
                  theme: {
                    ...current.theme,
                    buttonStyle: value as ProfileDocument["theme"]["buttonStyle"],
                  },
                }))
              }
            />
            {(document.mainLinkStyle?.radius ||
              document.linkGroups?.some((group) => group.style?.radius) ||
              document.blocks.some((block) => block.type === "link" && block.style.radius)) && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>Groups or links have custom shapes.</span>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={!advancedCustomization}
                  onClick={() =>
                    setDocument((current) => ({
                      ...current,
                      mainLinkStyle: current.mainLinkStyle && {
                        ...current.mainLinkStyle,
                        radius: undefined,
                      },
                      linkGroups: current.linkGroups?.map((group) =>
                        group.style?.radius
                          ? { ...group, style: { ...group.style, radius: undefined } }
                          : group,
                      ),
                      blocks: current.blocks.map((block) => {
                        if (block.type !== "link" || !block.style.radius) return block;
                        const style = { ...block.style };
                        delete style.radius;
                        return { ...block, style };
                      }),
                    }))
                  }
                >
                  Apply page shape to all links
                </Button>
              </div>
            )}
          </div>
        </details>
        <details className="design-option">
          <summary>Liquid glass</summary>
          <div className="space-y-3 pb-5">
            <div>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Set the default glass for links and social icons. Individual blocks can override
                these settings.
              </p>
            </div>
            <GlassSettingsControls
              value={resolveGlassSettings(document.theme)}
              disabled={!advancedCustomization}
              onChange={(glass) =>
                setDocument((current) => ({ ...current, theme: { ...current.theme, glass } }))
              }
            />
            <Button
              variant="ghost"
              type="button"
              disabled={!advancedCustomization || !document.theme.glass}
              className="text-xs text-muted-foreground"
              onClick={() =>
                setDocument((current) => {
                  const theme = { ...current.theme };
                  delete theme.glass;
                  return { ...current, theme };
                })
              }
            >
              Reset glass settings
            </Button>
          </div>
        </details>
        <details className="design-option">
          <summary>Typography</summary>
          <div className="space-y-3 pb-5">
            <div>
              <p className="mt-1 text-xs text-muted-foreground">
                Preview each type style before choosing.
              </p>
            </div>
            <VisualChoices
              label="Typography"
              options={fontChoices}
              value={document.theme.font}
              disabled={!advancedCustomization}
              onValueChange={(value) =>
                setDocument((current) => ({
                  ...current,
                  theme: {
                    ...current.theme,
                    font: value as ProfileDocument["theme"]["font"],
                  },
                }))
              }
            />
            <GoogleFontPicker
              value={document.theme.font}
              disabled={!advancedCustomization}
              onChange={(font) =>
                setDocument((current) => ({ ...current, theme: { ...current.theme, font } }))
              }
            />
          </div>
        </details>
      </fieldset>
    </>
  );
}
