import { createSign } from "node:crypto";
import { env } from "cloudflare:workers";

export function domainConnectConfigured() {
  const config = env as unknown as CloudflareEnv;
  return Boolean(
    config.DOMAIN_CONNECT_PRIVATE_KEY?.trim() && config.DOMAIN_CONNECT_KEY_HOST?.trim(),
  );
}

/** Cloudflare is the only trusted discovery target; never fetch customer-supplied URLs. */
export async function ownershipConnectUrl(hostname: string, token: string): Promise<string | null> {
  const config = env as unknown as CloudflareEnv;
  const privateKey = config.DOMAIN_CONNECT_PRIVATE_KEY;
  const keyHost = config.DOMAIN_CONNECT_KEY_HOST;
  if (!privateKey?.trim() || !keyHost?.trim()) return null;
  const labels = hostname.split(".");
  for (let i = 1; i < labels.length - 1; i++) {
    const zone = labels.slice(i).join(".");
    const dns = new URL("https://cloudflare-dns.com/dns-query");
    dns.searchParams.set("name", `_domainconnect.${zone}`);
    dns.searchParams.set("type", "TXT");
    const lookup = await fetch(dns, {
      headers: { accept: "application/dns-json" },
      signal: AbortSignal.timeout(5000),
    });
    if (!lookup.ok) continue;
    const data = (await lookup.json()) as { Answer?: { type: number; data: string }[] };
    if (
      !data.Answer?.some(
        (r) =>
          r.type === 16 &&
          r.data.replace(/^"|"$/g, "") === "api.cloudflare.com/client/v4/dns/domainconnect",
      )
    )
      continue;
    const api = "https://api.cloudflare.com/client/v4/dns/domainconnect";
    const settings = await fetch(`${api}/v2/${encodeURIComponent(zone)}/settings`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!settings.ok) continue;
    const template = await fetch(
      `${api}/v2/domainTemplates/providers/linkeh.ca/services/customdomain`,
      { signal: AbortSignal.timeout(5000) },
    );
    if (!template.ok) return null;
    const params = new URLSearchParams({
      domain: zone,
      host: labels.slice(0, i).join("."),
      groupId: "ownership",
      token,
      redirect_uri: `${config.APP_URL}/dashboard/domains/connect`,
    });
    const query = params.toString();
    const signature = createSign("RSA-SHA256")
      .update(query)
      .sign(privateKey.replace(/\\n/g, "\n"), "base64");
    return `https://dash.cloudflare.com/domainconnect/v2/domainTemplates/providers/linkeh.ca/services/customdomain/apply?${query}&key=${encodeURIComponent(keyHost)}&sig=${encodeURIComponent(signature)}`;
  }
  return null;
}
