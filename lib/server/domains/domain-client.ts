import { env } from "cloudflare:workers";
import { createDomainClient } from "@opencoredev/domain-sdk";
import { cloudflareSaaS } from "@opencoredev/domain-sdk/cloudflare";

export function domainClient() {
  const config = env as unknown as CloudflareEnv;
  if (!config.CLOUDFLARE_API_TOKEN || !config.CLOUDFLARE_ZONE_ID || !config.CLOUDFLARE_CNAME_TARGET)
    throw new Error("Cloudflare custom domains are not configured");
  return createDomainClient({
    provider: cloudflareSaaS({
      apiToken: config.CLOUDFLARE_API_TOKEN,
      zoneId: config.CLOUDFLARE_ZONE_ID,
      cnameTarget: config.CLOUDFLARE_CNAME_TARGET,
      // HTTP validation needs only the routing CNAME; Cloudflare validates the certificate once it resolves.
      ssl: { method: "http" },
    }),
  });
}
