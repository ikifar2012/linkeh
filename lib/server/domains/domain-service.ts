import { env } from "cloudflare:workers";
import { profileOwnerId } from "@/lib/server/account/queries";
import { createDomainClient } from "@opencoredev/domain-sdk";
import { cloudflareSaaS } from "@opencoredev/domain-sdk/cloudflare";

import { hasPaidAccess } from "@/lib/server/billing/billing-service";

// Removal stays available after a subscription ends.
export async function hasDomainAccess(profileId: string): Promise<boolean> {
  const ownerId = await profileOwnerId(profileId);
  return ownerId ? hasPaidAccess(ownerId) : false;
}

export function domainClient() {
  const config = env as unknown as CloudflareEnv;
  if (!config.CLOUDFLARE_API_TOKEN || !config.CLOUDFLARE_ZONE_ID || !config.CLOUDFLARE_CNAME_TARGET)
    throw new Error("Cloudflare custom domains are not configured");
  return createDomainClient({
    provider: cloudflareSaaS({
      apiToken: config.CLOUDFLARE_API_TOKEN,
      zoneId: config.CLOUDFLARE_ZONE_ID,
      cnameTarget: config.CLOUDFLARE_CNAME_TARGET,
      ssl: { method: "txt" },
    }),
  });
}

/** Query a fixed public DNS-over-HTTPS endpoint; never trust a browser-supplied result. */
export async function ownershipRecordExists(hostname: string, token: string): Promise<boolean> {
  const url = new URL("https://cloudflare-dns.com/dns-query");
  url.searchParams.set("name", `_linkeh-verification.${hostname}`);
  url.searchParams.set("type", "TXT");
  const response = await fetch(url, {
    headers: { accept: "application/dns-json" },
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error("DNS lookup failed");
  const data = (await response.json()) as {
    Status?: number;
    Answer?: { type: number; data: string }[];
  };
  if (data.Status !== 0 && data.Status !== 3) throw new Error("DNS lookup failed");
  return (data.Answer ?? []).some(
    (record) =>
      record.type === 16 &&
      record.data.replace(/"\s*"/g, "").replace(/^"|"$/g, "") === `linkeh-verify=${token}`,
  );
}
