export function publicOrigin(host: string | null) {
  const authority = (host ?? "").trim().toLowerCase();
  const port = /:(\d+)$/.exec(authority)?.[1];
  const rawHostname = authority.startsWith("[")
    ? authority.slice(0, authority.indexOf("]") + 1)
    : authority.replace(/:\d+$/, "");
  const hostname = rawHostname.replace(/\.$/, "");
  if (!hostname) return "https://linkeh.ca";
  const scheme = hostname === "localhost" || hostname === "127.0.0.1" ? "http" : "https";
  return `${scheme}://${hostname}${port ? `:${port}` : ""}`;
}
