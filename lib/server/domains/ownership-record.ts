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
