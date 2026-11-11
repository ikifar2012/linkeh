/** Build the creator address from the configured base domain and current local port. */
export function creatorAddress(username: string, baseDomain: string, origin: string): string {
  const base = baseDomain
    .trim()
    .toLowerCase()
    .replace(/^\.+|\.+$/g, "");
  if (base === "localhost") {
    const { protocol, port } = new URL(origin);
    return `${protocol}//${username}.localhost${port ? `:${port}` : ""}`;
  }
  return `https://${username}.${base}`;
}
