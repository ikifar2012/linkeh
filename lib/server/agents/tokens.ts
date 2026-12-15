import { auth } from "@/lib/server/auth";
import { isAccountDeleting } from "@/lib/server/account/queries";

const MAX_ACTIVE_TOKENS = 20;

export async function createApiToken(
  headers: Headers,
  name: string,
  scope: string = "full",
  lifetime: number = 0,
): Promise<{ ok: true; token: string; id: string } | { ok: false; error: string }> {
  if ((scope !== "read" && scope !== "full") || ![3600, 86400, 2592000, 0].includes(lifetime))
    return { ok: false, error: "Choose a token permission and lifetime." };
  const session = await auth.api.getSession({ headers });
  if (!session || (await isAccountDeleting(session.user.id)))
    return { ok: false, error: "Sign in again to manage tokens." };
  const label = name.trim();
  if (!label || label.length > 60)
    return { ok: false, error: "Name the token in 60 characters or fewer." };
  const existing = await listApiTokens(headers);
  if (existing.length >= MAX_ACTIVE_TOKENS)
    return { ok: false, error: "Revoke an unused token before creating another." };
  try {
    const created = await auth.api.createApiKey({
      body: {
        userId: session.user.id,
        name: label,
        permissions: { linkeh: [scope] },
        ...(lifetime ? { expiresIn: lifetime } : {}),
      },
    });
    return { ok: true, token: created.key, id: created.id };
  } catch {
    return { ok: false, error: "Couldn’t create the token. Please try again." };
  }
}

export async function listApiTokens(headers: Headers) {
  const result = await auth.api.listApiKeys({ headers });
  return result.apiKeys
    .filter((key) => !key.expiresAt || key.expiresAt.getTime() > Date.now())
    .map((key) => ({
      id: key.id,
      name: key.name ?? "Untitled",
      expiresAt: key.expiresAt?.getTime() ?? null,
      readOnly: key.permissions != null && !key.permissions.linkeh?.includes("full"),
      prefix: key.start ?? key.prefix ?? "lnk_",
      createdAt: key.createdAt.getTime(),
      lastUsedAt: key.lastRequest?.getTime() ?? null,
    }));
}

export async function revokeApiToken(headers: Headers, keyId: string) {
  await auth.api.deleteApiKey({ headers, body: { keyId } });
}

export type AgentIdentity = { userId: string; readOnly?: boolean };
export type AgentAuth =
  | { ok: true; userId: string; readOnly?: boolean }
  | { ok: false; reason: "invalid" | "rate_limited"; retryAfterSeconds?: number };

/** Verifies `Authorization: Bearer lnk_…` with Better Auth's API key plugin. */
export async function authenticateAgent(request: Request): Promise<AgentAuth> {
  const match = /^[Bb][Ee][Aa][Rr][Ee][Rr]\s+(lnk_\S+)$/.exec(
    request.headers.get("Authorization") ?? "",
  );
  if (!match) return { ok: false, reason: "invalid" };
  const result = await auth.api.verifyApiKey({ body: { key: match[1] } });
  if (!result.valid || !result.key) {
    const error = result.error as { code?: string; details?: { tryAgainIn?: number } } | null;
    return error?.code === "RATE_LIMITED"
      ? {
          ok: false,
          reason: "rate_limited",
          retryAfterSeconds: Math.max(1, Math.ceil((error.details?.tryAgainIn ?? 60_000) / 1000)),
        }
      : { ok: false, reason: "invalid" };
  }
  const userId = result.key.referenceId;
  if (await isAccountDeleting(userId)) return { ok: false, reason: "invalid" };
  // Only legacy keys have no permissions. Reject unknown scopes.
  const permissions = result.key.permissions;
  if (permissions == null) return { ok: true, userId };
  const scopes = permissions.linkeh;
  if (!Array.isArray(scopes) || scopes.length !== 1 || !["read", "full"].includes(scopes[0]))
    return { ok: false, reason: "invalid" };
  return { ok: true, userId, ...(scopes[0] === "read" ? { readOnly: true } : {}) };
}
