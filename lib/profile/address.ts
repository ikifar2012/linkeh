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

/** Resolve relative local media on the current host so browser requests remain same-origin. */
export function profileMediaUrl(
  media: string,
  host: string | null,
  baseDomain: string,
  marketingOrigin: string,
): string {
  if (baseDomain.toLowerCase() === "localhost" && host) {
    try {
      const current = new URL(`http://${host}`);
      if (
        (current.hostname === "localhost" ||
          current.hostname === "127.0.0.1" ||
          current.hostname.endsWith(".localhost")) &&
        !current.username &&
        !current.password &&
        current.pathname === "/" &&
        !current.search &&
        !current.hash
      )
        return new URL(media, current.origin).toString();
    } catch {
      // Fall back to the configured marketing origin for an invalid host.
    }
  }
  return new URL(media, marketingOrigin).toString();
}
