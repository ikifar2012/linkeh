import { cache } from "react";
import { findCustomDomainProfile } from "@/lib/server/domains/hostname";
import { validateUsername } from "@/lib/username";

export type HostnameResolution =
  | { kind: "marketing" }
  | { kind: "app" }
  | { kind: "media" }
  | { kind: "profile"; username: string }
  | { kind: "invalid" };

const reservedSubdomains = new Set(["www", "app", "media", "api", "setup"]);

function normalizeHostname(hostHeader: string | null): string {
  const host = (hostHeader ?? "").trim().toLowerCase();
  if (host.startsWith("[")) return host.slice(1, host.indexOf("]"));
  return host.replace(/:\d+$/, "").replace(/\.$/, "");
}

export const resolveHostname = cache(async function resolveHostname(
  hostHeader: string | null,
  baseDomain: string,
): Promise<HostnameResolution> {
  const hostname = normalizeHostname(hostHeader);
  const base = baseDomain
    .trim()
    .toLowerCase()
    .replace(/^\.+|\.+$/g, "");
  if (!hostname || !base) return { kind: "invalid" };
  if (hostname === base || (base === "localhost" && hostname === "127.0.0.1"))
    return { kind: "marketing" };
  if (hostname === `www.${base}`) return { kind: "marketing" };
  if (hostname === `app.${base}`) return { kind: "app" };
  if (hostname === `media.${base}`) return { kind: "media" };

  if (hostname.endsWith(`.${base}`)) {
    const subdomain = hostname.slice(0, -(base.length + 1));
    if (subdomain.includes(".") || reservedSubdomains.has(subdomain)) return { kind: "invalid" };
    const username = validateUsername(subdomain);
    return username.ok ? { kind: "profile", username: username.username } : { kind: "invalid" };
  }

  const domain = await findCustomDomainProfile(hostname);
  return domain ? { kind: "profile", username: domain.username } : { kind: "invalid" };
});
