"use client";
import type { Dispatch, SetStateAction } from "react";
import type { ProfileDocument } from "@/lib/profile/schema";
import { Button } from "@/components/ui/button";
import { sameTheme, resolveGlassSettings, hasLightBackground } from "@/lib/profile/theme";
import { GlassSettingsControls } from "@/components/glass-settings";
import { GoogleFontPicker } from "@/components/google-font-picker";
import { Slider } from "@/components/ui/slider";
import { VisualChoices } from "@/components/ui/visual-choices";
import { ColorField } from "@/components/ui/color-field";
import { pageShapeChoices, fontChoices } from "@/components/editor-choice-previews";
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
  return (
    <>
      {" "}
      <h2 className="text-lg font-semibold tracking-tight">Appearance</h2>
      <p className="mt-1 text-xs leading-5 text-muted-foreground">
        Choose a starting look for your page.
      </p>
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
        <div className="mt-4 grid grid-cols-1 gap-3 min-[480px]:grid-cols-3">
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
            {document.blocks.some((block) => block.type === "link" && block.style.radius) && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>Some links use their own shape.</span>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={!advancedCustomization}
                  onClick={() =>
                    setDocument((current) => ({
                      ...current,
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
