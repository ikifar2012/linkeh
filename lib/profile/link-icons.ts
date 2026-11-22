import { publicFaviconHostSchema, webLinkSchema } from "./url";

const socialHosts: Record<string, string[]> = {
  instagram: ["instagram.com"],
  tiktok: ["tiktok.com"],
  youtube: ["youtube.com", "youtu.be"],
  x: ["x.com"],
  twitter: ["twitter.com"],
  facebook: ["facebook.com", "fb.com", "fb.watch"],
  linkedin: ["linkedin.com"],
  github: ["github.com"],
  twitch: ["twitch.tv"],
  spotify: ["spotify.com"],
};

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
  return Object.entries(socialHosts).find(([, domains]) =>
    domains.some((domain) => host === domain || host.endsWith(`.${domain}`)),
  )?.[0];
}

/** Only a hostname is sent to the icon service, never the destination path or query. */
export function publicFaviconHost(input: string): string | undefined {
  const parsed = publicFaviconHostSchema.safeParse(input);
  return parsed.success ? parsed.data : undefined;
}
