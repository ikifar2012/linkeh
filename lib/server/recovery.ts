import { env } from "cloudflare:workers";
import { z } from "zod";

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
  const row = await runtime.DB.prepare(
    `INSERT INTO rate_limit (id, key, count, last_request) VALUES (?, ?, 1, ?)
    ON CONFLICT(key) DO UPDATE SET count = CASE WHEN last_request <= ? THEN 1 ELSE count + 1 END,
    last_request = CASE WHEN last_request <= ? THEN excluded.last_request ELSE last_request END RETURNING count`,
  )
    .bind(crypto.randomUUID(), key, now, now - windowMs, now - windowMs)
    .first<{ count: number }>();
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
  return runtime.DB.prepare(
    `SELECT t.user_id AS userId FROM recovery_tokens t
    INNER JOIN recovery_emails e ON e.user_id = t.user_id AND e.email = t.email
    WHERE t.token_hash = ? AND t.expires_at > ? LIMIT 1`,
  )
    .bind(hash, Date.now())
    .first<{ userId: string }>();
}
export async function consumeRecoveryToken(token: string | null | undefined, userId: string) {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return false;
  const hash = await recoveryDigest(`token:${token}`);
  const row = await runtime.DB.prepare(
    `DELETE FROM recovery_tokens WHERE token_hash = ? AND user_id = ? AND expires_at > ?
    AND EXISTS (SELECT 1 FROM recovery_emails e WHERE e.user_id = recovery_tokens.user_id AND e.email = recovery_tokens.email)
    RETURNING user_id`,
  )
    .bind(hash, userId, Date.now())
    .first();
  return Boolean(row);
}
