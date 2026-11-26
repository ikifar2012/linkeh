import { env } from "cloudflare:workers";
import { and, eq, exists, gt, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { rateLimits, recoveryEmails, recoveryTokens } from "@/db/schema";
import { z } from "zod";

const db = drizzle(env.DB);
const runtime = env as unknown as CloudflareEnv;
export const RECOVERY_COOKIE = runtime.APP_URL.startsWith("https://")
  ? "__Host-linkeh-recovery"
  : "linkeh-recovery";
export const RECOVERY_CONTEXT = "linkeh-passkey-recovery";
export const recoveryEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .email()
  .refine((email) => !email.endsWith("@passkey.invalid"));
export function recoveryConfigured() {
  return Boolean(runtime.NIGHTMAIL_API_KEY && runtime.NIGHTMAIL_FROM);
}

/** Hash secrets before storing them; a keyed digest also protects short verification codes. */
export async function recoveryDigest(value: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(runtime.BETTER_AUTH_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const bytes = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
export function randomRecoveryToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}
export function randomRecoveryCode() {
  const numbers = new Uint32Array(1);
  // Rejection sampling avoids introducing modulo bias in the eight-digit code.
  do crypto.getRandomValues(numbers);
  while (numbers[0] >= 4_200_000_000);
  return String(numbers[0] % 100_000_000).padStart(8, "0");
}
/** Atomic fixed-window limit; identifiers are keyed hashes, not stored addresses or IPs. */
export async function recoveryRateLimit(
  scope: string,
  value: string,
  limit: number,
  windowMs: number,
) {
  const key = `recovery:${scope}:${await recoveryDigest(value)}`;
  const now = Date.now();
  const [row] = await db
    .insert(rateLimits)
    .values({ id: crypto.randomUUID(), key, count: 1, lastRequest: now })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`CASE WHEN ${rateLimits.lastRequest} <= ${now - windowMs} THEN 1 ELSE ${rateLimits.count} + 1 END`,
        lastRequest: sql`CASE WHEN ${rateLimits.lastRequest} <= ${now - windowMs} THEN excluded.last_request ELSE ${rateLimits.lastRequest} END`,
      },
    })
    .returning({ count: rateLimits.count });
  return (row?.count ?? limit + 1) <= limit;
}
export async function sendRecoveryMail(to: string, subject: string, text: string) {
  if (!recoveryConfigured()) throw new Error("Recovery email is not configured.");
  const response = await fetch("https://nightmail.dev/v1/emails/send", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${runtime.NIGHTMAIL_API_KEY}`,
      "Content-Type": "application/json",
      "Idempotency-Key": crypto.randomUUID(),
    },
    body: JSON.stringify({ from: runtime.NIGHTMAIL_FROM, to: [to], subject, text }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Nightmail rejected the message (${response.status}).`);
}
export async function recoveryTokenUser(token: string | null | undefined) {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const hash = await recoveryDigest(`token:${token}`);
  const [row] = await db
    .select({ userId: recoveryTokens.userId })
    .from(recoveryTokens)
    .innerJoin(
      recoveryEmails,
      and(
        eq(recoveryEmails.userId, recoveryTokens.userId),
        eq(recoveryEmails.email, recoveryTokens.email),
      ),
    )
    .where(and(eq(recoveryTokens.tokenHash, hash), gt(recoveryTokens.expiresAt, Date.now())))
    .limit(1);
  return row ?? null;
}
export async function consumeRecoveryToken(token: string | null | undefined, userId: string) {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return false;
  const hash = await recoveryDigest(`token:${token}`);
  const rows = await db
    .delete(recoveryTokens)
    .where(
      and(
        eq(recoveryTokens.tokenHash, hash),
        eq(recoveryTokens.userId, userId),
        gt(recoveryTokens.expiresAt, Date.now()),
        exists(
          db
            .select({ userId: recoveryEmails.userId })
            .from(recoveryEmails)
            .where(
              and(
                eq(recoveryEmails.userId, recoveryTokens.userId),
                eq(recoveryEmails.email, recoveryTokens.email),
              ),
            ),
        ),
      ),
    )
    .returning({ userId: recoveryTokens.userId });
  return rows.length > 0;
}
