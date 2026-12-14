import { socialPlatformHosts } from "./social-platforms";

const platforms = new Map(
  Object.entries(socialPlatformHosts).flatMap(([platform, hosts]) =>
    hosts.map((host) => [host, platform] as const),
  ),
);

// Keep icon rendering independent of the editor's validation library.
export function linkHostname(input: string): string | undefined {
  const value = input.trim();
  if (!value || value.length > 2048) return undefined;
  try {
    const url = new URL(value);
    if ((url.protocol !== "http:" && url.protocol !== "https:") || url.username || url.password)
      return undefined;
    return url.hostname.toLowerCase().replace(/\.$/, "") || undefined;
  } catch {
    return undefined;
  }
}

export function socialPlatformForHost(host: string | undefined): string | undefined {
  while (host) {
    const match = platforms.get(host);
    if (match) return match;
    const dot = host.indexOf(".");
    if (dot === -1) break;
    host = host.slice(dot + 1);
  }
}

export function socialPlatformForLink(input: string): string | undefined {
  return socialPlatformForHost(linkHostname(input));
}

export function isPublicFaviconHost(value: string): boolean {
  if (!value || /[\s/?#:@\\]/.test(value) || !value.includes(".")) return false;
  if (/^[\d.]+$/.test(value)) return false;
  if (/\.(?:localhost|local|internal|test|invalid|example|onion)$/.test(value)) return false;
  const labels = value.split(".");
  if (labels.some((label) => label.length > 63 || !/^[a-z\d](?:[a-z\d-]*[a-z\d])?$/i.test(label)))
    return false;
  return /^[a-z][a-z\d-]+$/i.test(labels.at(-1) ?? "");
}

/** Only a hostname is sent to the icon service, never the destination path or query. */
export function publicFaviconHost(input: string): string | undefined {
  const value = input.trim();
  if (value.length > 253) return undefined;
  const host = value.toLowerCase().replace(/\.$/, "");
  return isPublicFaviconHost(host) ? host : undefined;
}

/** Keep browser and edge cache keys in sync after adding the fallback provider. */
export function linkIconPath(host: string): string {
  return `/api/link-icon?host=${encodeURIComponent(host)}&v=2`;
}
