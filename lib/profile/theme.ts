/** Resolve portable theme/style tokens to CSS without coupling the JSON schema to a UI. */
export function borderRadiusFor(value?: string): string {
  if (value === "pill") return "9999px";
  if (value === "small") return "8px";
  if (value === "medium") return "12px";
  if (value === "none" || value === "square") return "0";
  return "18px";
}
import type { ProfileDocument } from "./schema";

type Theme = ProfileDocument["theme"];

export type GlassSettings = NonNullable<Theme["glass"]>;
export const defaultGlassSettings: GlassSettings = {
  tint: 0.08,
  blur: 2,
  refraction: 0.65,
  swell: true,
};

export function resolveGlassSettings(theme: Theme, override?: GlassSettings): GlassSettings {
  return override ?? theme.glass ?? defaultGlassSettings;
}

export function fontFamilyFor(font: Theme["font"]): string {
  if (font.startsWith("google:")) return `${JSON.stringify(font.slice(7))},sans-serif`;
  const families: Record<Theme["font"], string> = {
    system: '-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif',
    serif: "Georgia,serif",
    mono: "ui-monospace,monospace",
    inter: '"Inter Variable",sans-serif',
    "dm-sans": '"DM Sans Variable",sans-serif',
    "space-grotesk": '"Space Grotesk Variable",sans-serif',
    lora: '"Lora Variable",Georgia,serif',
    "playfair-display": '"Playfair Display Variable",Georgia,serif',
  };
  return families[font] ?? families.system;
}

/** Keep glass legible on both light and dark creator palettes. */
export function hasLightBackground(color: string): boolean {
  const channels = [1, 3, 5].map((offset) => {
    const value = Number.parseInt(color.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722 > 0.45;
}

/** Free starting looks. Their values are validated on the server as well as shown in the editor. */
export const basicThemes: ReadonlyArray<{ id: string; name: string; theme: Theme }> = [
  {
    id: "night",
    name: "Night",
    theme: {
      background: "#000000",
      foreground: "#F5F5F7",
      accent: "#F5F5F7",
      font: "system",
      buttonStyle: "rounded",
    },
  },
  {
    id: "paper",
    name: "Paper",
    theme: {
      background: "#FAFAF8",
      foreground: "#191919",
      accent: "#454545",
      font: "system",
      buttonStyle: "rounded",
    },
  },
  {
    id: "blue-hour",
    name: "Blue hour",
    theme: {
      background: "#091626",
      foreground: "#F3F7FF",
      accent: "#A3C8F5",
      font: "system",
      buttonStyle: "rounded",
    },
  },
];

export function sameTheme(left: Theme, right: Theme): boolean {
  return (
    left.background.toLowerCase() === right.background.toLowerCase() &&
    left.foreground.toLowerCase() === right.foreground.toLowerCase() &&
    left.accent.toLowerCase() === right.accent.toLowerCase() &&
    left.font === right.font &&
    left.buttonStyle === right.buttonStyle
  );
}

export function isBasicTheme(theme: Theme): boolean {
  return basicThemes.some((preset) => sameTheme(theme, preset.theme));
}

// Shared social and fallback material. Keep tint strength separate from the shader tint color.
export function profileGlassStyle(glass: GlassSettings) {
  return {
    "--glass-color": glass.tintColor ?? "var(--profile-highlight)",
    "--profile-glass-tint": `${glass.tint * 100}%`,
    "--glass-frost": `${glass.blur}px`,
    "--glass-saturation": glass.saturation ?? 1,
    "--glass-light": `${(glass.light ?? 0.8) * 12}%`,
    "--glass-rim": `${(glass.rim ?? 0.8) * 22}%`,
    "--glass-edge": `${glass.refraction * 5}px`,
    "--glass-reflection": `${(glass.reflection ?? 0.5) * 22}%`,
    "--glass-shadow": (glass.shadow ?? 0.25) * 0.5,
    "--glass-response": glass.swell ? 1 : 0,
  };
}

export type LinkStyle = NonNullable<ProfileDocument["mainLinkStyle"]>;

export function groupLinkStyle(
  document: Pick<ProfileDocument, "linkGroups" | "mainLinkStyle">,
  id?: string,
) {
  return id ? document.linkGroups?.find((group) => group.id === id)?.style : document.mainLinkStyle;
}

// Page colors describe the canvas. A solid button reverses foreground and background.
export function resolveLinkStyle(theme: Theme, group?: LinkStyle, overrides?: LinkStyle) {
  const style = { ...theme.buttons, ...group, ...overrides };
  const finish = style.finish ?? "glass";
  const solidText =
    style.background && /^#[0-9a-f]{6}$/i.test(style.background)
      ? hasLightBackground(style.background)
        ? "#111111"
        : "#ffffff"
      : theme.background;
  return {
    ...style,
    finish,
    foreground: style.foreground ?? (finish === "solid" ? solidText : theme.foreground),
    glass: resolveGlassSettings(theme, style.glass),
    height: style.height ?? 64,
    fontSize: style.fontSize ?? 15,
    icons: style.icons ?? true,
    arrows: style.arrows ?? true,
  };
}
