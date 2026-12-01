import { requireMcpAuth } from "@better-auth/mcp";
import { isAccountDeleting } from "@/lib/server/account/queries";
import { AUTH_ISSUER, auth, MCP_RESOURCE, MCP_SCOPE } from "@/lib/server/auth";
import { authenticateAgent } from "@/lib/server/agents/tokens";

export const AGENT_HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
const MAX_BODY_BYTES = 32_768;

export function agentJson(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return Response.json(body, { status, headers: { ...AGENT_HEADERS, ...headers } });
}

function invalidOAuthToken() {
  const metadata = new URL("/.well-known/oauth-protected-resource/api/mcp", MCP_RESOURCE);
  return agentJson({ error: "Invalid access token." }, 401, {
    "WWW-Authenticate": `Bearer error="invalid_token", resource_metadata="${metadata}"`,
  });
}

export async function requireAgent(request: Request): Promise<string | Response> {
  const result = await authenticateAgent(request);
  if (result.ok) return result.userId;
  if (result.reason === "rate_limited")
    return agentJson({ error: "Too many requests. Slow down and retry." }, 429, {
      "Retry-After": String(result.retryAfterSeconds ?? 60),
    });
  return agentJson(
    {
      error:
        "Send a valid Linkeh API token as `Authorization: Bearer lnk_…`. Create one in Settings.",
    },
    401,
    { "WWW-Authenticate": 'Bearer realm="linkeh"' },
  );
}

/**
 * Accepts either a `lnk_` API token or an OAuth access token issued to an MCP
 * client such as Claude or ChatGPT. Unauthenticated requests get the RFC 9728
 * challenge that starts the client's OAuth flow.
 */
export async function withAgent(
  request: Request,
  run: (userId: string) => Promise<Response>,
): Promise<Response> {
  if (/^[Bb][Ee][Aa][Rr][Ee][Rr]\s+lnk_/.test(request.headers.get("Authorization") ?? "")) {
    const userId = await requireAgent(request);
    return userId instanceof Response ? userId : run(userId);
  }
  return requireMcpAuth(
    auth,
    async (_request, claims) => {
      const userId = claims.sub;
      const clientId = claims.client_id;
      const consentId = claims.linkeh_consent_id;
      if (
        !userId ||
        typeof clientId !== "string" ||
        typeof consentId !== "string" ||
        (await isAccountDeleting(userId))
      )
        return invalidOAuthToken();
      const { adapter } = await auth.$context;
      const consent = await adapter.findOne({
        model: "oauthConsent",
        where: [
          { field: "id", value: consentId },
          { field: "userId", value: userId },
          { field: "clientId", value: clientId },
        ],
      });
      if (!consent) return invalidOAuthToken();
      return run(userId);
    },
    { resource: MCP_RESOURCE, issuer: AUTH_ISSUER, requiredScopes: [MCP_SCOPE] },
  )(request);
}

export async function readJsonBody(
  request: Request,
): Promise<{ ok: true; value: unknown } | { ok: false }> {
  const reader = request.body?.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  if (reader) {
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_BODY_BYTES) {
          void reader.cancel().catch(() => {});
          return { ok: false };
        }
        text += decoder.decode(value, { stream: true });
      }
      text += decoder.decode();
    } finally {
      reader.releaseLock();
    }
  }
  if (!text.trim()) return { ok: true, value: {} };
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false };
  }
}
