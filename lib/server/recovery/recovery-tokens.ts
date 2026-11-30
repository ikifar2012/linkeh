import { env } from "cloudflare:workers";
import { findRecoveryTokenUser, consumeRecoveryTokenRecord } from "./records";

const runtime = env as unknown as CloudflareEnv;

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

export async function recoveryTokenUser(token: string | null | undefined) {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const hash = await recoveryDigest(`token:${token}`);
  return findRecoveryTokenUser(hash);
}
export async function consumeRecoveryToken(token: string | null | undefined, userId: string) {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return false;
  const hash = await recoveryDigest(`token:${token}`);
  return consumeRecoveryTokenRecord(hash, userId);
}
