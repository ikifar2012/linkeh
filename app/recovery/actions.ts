"use server";

import { headers } from "next/headers";
import { env } from "cloudflare:workers";
import { auth } from "@/lib/server/auth";
import {
  recoveryConfigured,
  recoveryDigest,
  recoveryEmailSchema,
  recoveryRateLimit,
  randomRecoveryCode,
  randomRecoveryToken,
  sendRecoveryMail,
} from "@/lib/server/recovery";

const runtime = env as unknown as CloudflareEnv;
const unavailable = "Recovery email is not configured yet. Add another passkey as a backup.";
async function currentUser() {
  return (await auth.api.getSession({ headers: await headers() }))?.user ?? null;
}
export async function recoveryEmailStatus() {
  const user = await currentUser();
  if (!user) return { configured: false, email: null };
  const row = await env.DB.prepare("SELECT email FROM recovery_emails WHERE user_id = ?")
    .bind(user.id)
    .first<{ email: string }>();
  return { configured: recoveryConfigured(), email: row?.email ?? null };
}
export async function sendRecoveryVerification(
  input: string,
): Promise<{ ok: boolean; error?: string }> {
  const user = await currentUser();
  if (!user) return { ok: false, error: "Sign in with a passkey first." };
  if (!recoveryConfigured()) return { ok: false, error: unavailable };
  const parsed = recoveryEmailSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Enter a valid recovery email address." };
  if (!(await recoveryRateLimit("setup", user.id, 5, 3600_000)))
    return { ok: false, error: "Too many requests. Try again later." };
  const code = randomRecoveryCode();
  const codeHash = await recoveryDigest(`verify:${user.id}:${code}`);
  await env.DB.prepare(
    `INSERT INTO recovery_email_challenges (user_id, email, code_hash, expires_at, attempts) VALUES (?, ?, ?, ?, 0)
    ON CONFLICT(user_id) DO UPDATE SET email = excluded.email, code_hash = excluded.code_hash, expires_at = excluded.expires_at, attempts = 0`,
  )
    .bind(user.id, parsed.data, codeHash, Date.now() + 15 * 60_000)
    .run();
  try {
    await sendRecoveryMail(
      parsed.data,
      "Confirm your Linkeh recovery email",
      `Your Linkeh recovery email verification code is ${code}.\n\nEnter this code in your account settings within 15 minutes. If you didn't request it, you can ignore this email.`,
    );
    return { ok: true };
  } catch {
    await env.DB.prepare(
      "DELETE FROM recovery_email_challenges WHERE user_id = ? AND code_hash = ?",
    )
      .bind(user.id, codeHash)
      .run();
    return { ok: false, error: "Couldn’t send the verification email. Please try again." };
  }
}
export async function verifyRecoveryEmail(
  code: string,
): Promise<{ ok: boolean; email?: string; error?: string }> {
  const user = await currentUser();
  if (!user) return { ok: false, error: "Sign in with a passkey first." };
  if (!/^\d{8}$/.test(code.trim()))
    return { ok: false, error: "Enter the eight-digit code from your email." };
  const hash = await recoveryDigest(`verify:${user.id}:${code.trim()}`);
  const challenge = await env.DB.prepare(
    `DELETE FROM recovery_email_challenges WHERE user_id = ? AND code_hash = ? AND expires_at > ? AND attempts < 5 RETURNING email`,
  )
    .bind(user.id, hash, Date.now())
    .first<{ email: string }>();
  if (!challenge) {
    await env.DB.prepare(
      "UPDATE recovery_email_challenges SET attempts = attempts + 1 WHERE user_id = ? AND attempts < 5",
    )
      .bind(user.id)
      .run();
    return { ok: false, error: "That code is invalid or expired. Request a new one." };
  }
  try {
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO recovery_emails (user_id, email, verified_at) VALUES (?, ?, ?)
        ON CONFLICT(user_id) DO UPDATE SET email = excluded.email, verified_at = excluded.verified_at`,
      ).bind(user.id, challenge.email, Date.now()),
      env.DB.prepare("DELETE FROM recovery_tokens WHERE user_id = ?").bind(user.id),
    ]);
    return { ok: true, email: challenge.email };
  } catch {
    return { ok: false, error: "Couldn’t save that address. It may already be in use." };
  }
}
export async function removeRecoveryEmail(): Promise<{ ok: boolean }> {
  const user = await currentUser();
  if (!user) return { ok: false };
  await env.DB.batch([
    env.DB.prepare("DELETE FROM recovery_email_challenges WHERE user_id = ?").bind(user.id),
    env.DB.prepare("DELETE FROM recovery_tokens WHERE user_id = ?").bind(user.id),
    env.DB.prepare("DELETE FROM recovery_emails WHERE user_id = ?").bind(user.id),
  ]);
  return { ok: true };
}
export async function requestPasskeyRecovery(
  input: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!recoveryConfigured()) return { ok: false, error: unavailable };
  const requestHeaders = await headers();
  const ip = requestHeaders.get("cf-connecting-ip") ?? "unknown";
  const parsed = recoveryEmailSchema.safeParse(input);
  const email = parsed.success ? parsed.data : input.trim().toLowerCase().slice(0, 254);
  if (
    !(await recoveryRateLimit("request-ip", ip, 15, 3600_000)) ||
    !(await recoveryRateLimit("request-email", email, 4, 3600_000))
  )
    return { ok: true };
  if (!parsed.success) return { ok: true };
  const account = await env.DB.prepare("SELECT user_id FROM recovery_emails WHERE email = ?")
    .bind(email)
    .first<{ user_id: string }>();
  if (!account) return { ok: true };
  const token = randomRecoveryToken();
  const hash = await recoveryDigest(`token:${token}`);
  await env.DB.prepare("DELETE FROM recovery_tokens WHERE expires_at < ?").bind(Date.now()).run();
  await env.DB.prepare(
    "INSERT INTO recovery_tokens (token_hash, user_id, email, expires_at) VALUES (?, ?, ?, ?)",
  )
    .bind(hash, account.user_id, email, Date.now() + 15 * 60_000)
    .run();
  const url = new URL("/recovery/restore", runtime.APP_URL);
  url.hash = token;
  try {
    await sendRecoveryMail(
      email,
      "Restore your Linkeh passkey",
      `Open this link to create a replacement passkey for your Linkeh account:\n\n${url}\n\nThe link expires in 15 minutes and can be used once. If you didn't request it, you can ignore this email.`,
    );
  } catch {
    await env.DB.prepare("DELETE FROM recovery_tokens WHERE token_hash = ?").bind(hash).run();
  }
  return { ok: true };
}
