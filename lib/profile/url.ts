/** Add HTTPS to ordinary web addresses without rewriting explicit schemes or local asset paths. */
export function normalizeWebAddress(input: string): string {
  const value = input.trim();
  if (!value) return "";
  if (value.startsWith("//")) return `https:${value}`;
  if (value.startsWith("/")) return value;
  const hostWithPort = /^[a-z\d-]+(?:\.[a-z\d-]+)+:\d+(?:[/?#]|$)/i.test(value);
  if (!hostWithPort && /^[a-z][a-z\d+.-]*:/i.test(value)) return value;
  return `https://${value}`;
}

/** A local monogram for a link host; public views never contact linked sites. */
export function siteLabelFor(link: string): string | undefined {
  try {
    const url = new URL(link);
    if (url.protocol !== "http:" && url.protocol !== "https:") return undefined;
    return (
      url.hostname
        .replace(/^www\./i, "")
        .split(".")[0]
        ?.slice(0, 1) || undefined
    );
  } catch {
    return undefined;
  }
}
