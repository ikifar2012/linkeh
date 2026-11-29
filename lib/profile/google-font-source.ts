import families from "./google-fonts.json";
import weights from "./google-font-weights.json";

const knownFamilies = new Set(families);
export function isGoogleFontFamily(name: string): boolean {
  return knownFamilies.has(name);
}

export function googleFontRequestFamily(name: string): string {
  const variants = (weights as Record<string, string[]>)[name];
  return variants ? `${name}:wght@${variants.join(";")}` : name;
}

export function isGoogleFontPath(path: string): boolean {
  return (
    path.length <= 300 &&
    /^\/s\/[a-zA-Z0-9_-]+\/v\d+\/[a-zA-Z0-9_.-]+\.woff2$/.test(path) &&
    !path.includes("..")
  );
}

export function fontFileUrl(path: string, family?: string): string {
  return `/api/fonts/file?path=${encodeURIComponent(path)}${family ? `&family=${encodeURIComponent(family)}` : ""}`;
}

export function googleFontFamiliesForPath(path: string): string[] {
  const slug = path.split("/")[2];
  if (!slug) return [];
  return families.filter(
    (name) => name.toLowerCase().replace(/[^a-z0-9]/g, "") === slug.toLowerCase(),
  );
}

export function localizeGoogleFontCss(css: string, family?: string): string | null {
  let invalid = false;
  const result = css.replace(/url\((['"]?)(.*?)\1\)/g, (_match, _quote, value: string) => {
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      invalid = true;
      return "";
    }
    if (
      url.protocol !== "https:" ||
      url.hostname !== "fonts.gstatic.com" ||
      url.port ||
      url.search ||
      url.hash ||
      !isGoogleFontPath(url.pathname)
    ) {
      invalid = true;
      return "";
    }
    return `url("${fontFileUrl(url.pathname, family)}")`;
  });
  return invalid || !result.includes("/api/fonts/file?path=") ? null : result;
}
