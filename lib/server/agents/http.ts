import { authenticateAgent } from "@/lib/server/agents/tokens";

export const AGENT_HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
const MAX_BODY_BYTES = 32_768;

export function agentJson(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return Response.json(body, { status, headers: { ...AGENT_HEADERS, ...headers } });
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

export async function readJsonBody(
  request: Request,
): Promise<{ ok: true; value: unknown } | { ok: false }> {
  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > MAX_BODY_BYTES) return { ok: false };
  if (!text.trim()) return { ok: true, value: {} };
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false };
  }
}
