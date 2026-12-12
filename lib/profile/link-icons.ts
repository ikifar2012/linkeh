import { publicFaviconHostSchema, webLinkSchema } from "./url";

import { socialPlatformHosts } from "./social-platforms";

export function linkHostname(input: string): string | undefined {
  const parsed = webLinkSchema.safeParse(input);
  if (!parsed.success) return undefined;
  try {
    return new URL(parsed.data).hostname.toLowerCase().replace(/\.$/, "");
  } catch {
    return undefined;
  }
}

export function socialPlatformForLink(input: string): string | undefined {
  const host = linkHostname(input);
  if (!host) return undefined;
  return Object.entries(socialPlatformHosts).find(([, domains]) =>
    domains.some((domain) => host === domain || host.endsWith(`.${domain}`)),
  )?.[0];
}

/** Only a hostname is sent to the icon service, never the destination path or query. */
export function publicFaviconHost(input: string): string | undefined {
  const parsed = publicFaviconHostSchema.safeParse(input);
  return parsed.success ? parsed.data : undefined;
}

/** Keep browser and edge cache keys in sync after adding the fallback provider. */
export function linkIconPath(host: string): string {
  return `/api/link-icon?host=${encodeURIComponent(host)}&v=2`;
}
