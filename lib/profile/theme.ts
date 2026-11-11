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

export function fontFamilyFor(font: Theme["font"]): string {
  return font === "serif"
    ? "Georgia,serif"
    : font === "mono"
      ? "ui-monospace,monospace"
      : "system-ui,sans-serif";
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
