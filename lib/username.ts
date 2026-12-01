const reservedUsernames = new Set([
  "www",
  "app",
  "api",
  "admin",
  "support",
  "help",
  "contact",
  "media",
  "setup",
  "assets",
  "static",
  "cdn",
  "login",
  "signup",
  "register",
  "dashboard",
  "settings",
  "domains",
  "analytics",
  "about",
  "terms",
  "privacy",
  "status",
  "mail",
  "ftp",
  "localhost",
  "linkeh",
]);

export function normalizeUsername(value: string): string {
  return value.normalize("NFKC").toLowerCase();
}

export function validateUsername(
  value: string,
): { ok: true; username: string } | { ok: false; error: string } {
  const username = normalizeUsername(value.trim());
  if (username.length < 3 || username.length > 30)
    return { ok: false, error: "Username must be 3 to 30 characters." };
  if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(username))
    return { ok: false, error: "Use lowercase letters, numbers, and internal hyphens only." };
  if (reservedUsernames.has(username)) return { ok: false, error: "That username is reserved." };
  return { ok: true, username };
}
