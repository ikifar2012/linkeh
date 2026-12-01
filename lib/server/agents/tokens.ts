import { and, desc, eq, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { env } from "cloudflare:workers";
import { apiTokens } from "@/db/schema";
import { isAccountDeleting } from "@/lib/server/account/queries";

const db = drizzle(env.DB);
const TOKEN_PREFIX = "lnk_";
const MAX_ACTIVE_TOKENS = 20;
const LAST_USED_GRANULARITY_MS = 10 * 60_000;

async function hashToken(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function createApiToken(
  userId: string,
  name: string,
): Promise<{ ok: true; token: string } | { ok: false; error: string }> {
  const label = name.trim();
  if (!label || label.length > 60)
    return { ok: false, error: "Name the token in 60 characters or fewer." };
  const active = await db
    .select({ id: apiTokens.id })
    .from(apiTokens)
    .where(and(eq(apiTokens.userId, userId), isNull(apiTokens.revokedAt)));
  if (active.length >= MAX_ACTIVE_TOKENS)
    return { ok: false, error: "Revoke an unused token before creating another." };
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const secret = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  const token = `${TOKEN_PREFIX}${secret}`;
  await db.insert(apiTokens).values({
    id: crypto.randomUUID(),
    userId,
    name: label,
    tokenHash: await hashToken(token),
    prefix: token.slice(0, TOKEN_PREFIX.length + 6),
    createdAt: Date.now(),
  });
  return { ok: true, token };
}

export async function listApiTokens(userId: string) {
  return db
    .select({
      id: apiTokens.id,
      name: apiTokens.name,
      prefix: apiTokens.prefix,
      createdAt: apiTokens.createdAt,
      lastUsedAt: apiTokens.lastUsedAt,
    })
    .from(apiTokens)
    .where(and(eq(apiTokens.userId, userId), isNull(apiTokens.revokedAt)))
    .orderBy(desc(apiTokens.createdAt));
}

export async function revokeApiToken(userId: string, id: string) {
  await db
    .update(apiTokens)
    .set({ revokedAt: Date.now() })
    .where(and(eq(apiTokens.id, id), eq(apiTokens.userId, userId), isNull(apiTokens.revokedAt)));
}

/** Resolves `Authorization: Bearer lnk_…` to the owning user id, or null. */
export async function authenticateAgent(request: Request): Promise<string | null> {
  const match = /^Bearer\s+(lnk_[0-9a-f]{64})$/.exec(request.headers.get("Authorization") ?? "");
  if (!match) return null;
  const [row] = await db
    .select({ id: apiTokens.id, userId: apiTokens.userId, lastUsedAt: apiTokens.lastUsedAt })
    .from(apiTokens)
    .where(and(eq(apiTokens.tokenHash, await hashToken(match[1])), isNull(apiTokens.revokedAt)))
    .limit(1);
  if (!row || (await isAccountDeleting(row.userId))) return null;
  const now = Date.now();
  if (!row.lastUsedAt || now - row.lastUsedAt > LAST_USED_GRANULARITY_MS)
    await db.update(apiTokens).set({ lastUsedAt: now }).where(eq(apiTokens.id, row.id));
  return row.userId;
}
