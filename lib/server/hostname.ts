import { and, eq, gt, isNotNull, isNull, or } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { env } from "cloudflare:workers";
import { customDomains, profiles, subscriptions } from "@/db/schema";
import { validateUsername } from "@/lib/username";

export type HostnameResolution =
  | { kind: "marketing" }
  | { kind: "app" }
  | { kind: "media" }
  | { kind: "profile"; username: string }
  | { kind: "invalid" };

const reservedSubdomains = new Set(["www", "app", "media", "api"]);

function normalizeHostname(hostHeader: string | null): string {
  const host = (hostHeader ?? "").trim().toLowerCase();
  if (host.startsWith("[")) return host.slice(1, host.indexOf("]"));
  return host.replace(/:\d+$/, "").replace(/\.$/, "");
}

export async function resolveHostname(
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

  const db = drizzle((env as unknown as CloudflareEnv).DB);
  const [domain] = await db
    .select({ username: profiles.username })
    .from(customDomains)
    .innerJoin(profiles, eq(customDomains.profileId, profiles.id))
    .innerJoin(subscriptions, eq(subscriptions.profileId, profiles.id))
    .where(
      and(
        eq(customDomains.hostname, hostname),
        eq(customDomains.status, "active"),
        isNotNull(customDomains.verifiedAt),
        eq(profiles.status, "active"),
        eq(subscriptions.plan, "pro"),
        or(eq(subscriptions.status, "active"), eq(subscriptions.status, "trialing")),
        or(isNull(subscriptions.currentPeriodEnd), gt(subscriptions.currentPeriodEnd, Date.now())),
      ),
    )
    .limit(1);
  return domain ? { kind: "profile", username: domain.username } : { kind: "invalid" };
}
