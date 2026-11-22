import { z } from "zod";

export const webLinkSchema = z
  .string()
  .trim()
  .min(1)
  .max(2048)
  .url("Enter a full link beginning with https:// or http://.")
  .refine((value) => {
    try {
      const url = new URL(value);
      return (
        ["http:", "https:"].includes(url.protocol) &&
        !url.username &&
        !url.password &&
        Boolean(url.hostname)
      );
    } catch {
      return false;
    }
  }, "Enter a valid HTTP or HTTPS link without embedded credentials.")
  .transform((value) => value.replace(/^http:/i, "https:"));

export const publicFaviconHostSchema = z
  .string()
  .trim()
  .min(1)
  .max(253)
  .transform((value) => value.toLowerCase().replace(/\.$/, ""))
  .refine((value) => {
    if (!value || /[\s/?#:@\\]/.test(value) || !value.includes(".")) return false;
    if (/^[\d.]+$/.test(value)) return false;
    if (/\.(?:localhost|local|internal|test|invalid|example|onion)$/.test(value)) return false;
    const labels = value.split(".");
    if (labels.some((label) => label.length > 63 || !/^[a-z\d](?:[a-z\d-]*[a-z\d])?$/i.test(label)))
      return false;
    return /^[a-z][a-z\d-]+$/i.test(labels.at(-1) ?? "");
  }, "Enter a public domain name.");

/** Add HTTPS to ordinary web addresses without rewriting unsupported schemes or local asset paths. */
export function normalizeWebAddress(input: string): string {
  const value = input.trim();
  if (!value) return "";
  if (value.startsWith("//")) return `https:${value}`;
  if (value.startsWith("/")) return value;
  if (/^http:/i.test(value)) return value.replace(/^http:/i, "https:");
  const hostWithPort = /^[a-z\d-]+(?:\.[a-z\d-]+)+:\d+(?:[/?#]|$)/i.test(value);
  if (!hostWithPort && /^[a-z][a-z\d+.-]*:/i.test(value)) return value;
  return `https://${value}`;
}

/** A local monogram fallback for a link host. */
export function siteLabelFor(link: string): string | undefined {
  const parsed = webLinkSchema.safeParse(link);
  if (!parsed.success) return undefined;
  try {
    const url = new URL(parsed.data);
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
