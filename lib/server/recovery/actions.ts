import { and, eq, gt, inArray, lt, notExists, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import {
  accountDeletions,
  billingOrders,
  recoveryEmails,
  recoveryEmailChallenges,
  recoveryTokens,
  users,
} from "@/db/schema";
import { headers } from "next/headers";
import { env } from "cloudflare:workers";
import { auth } from "@/lib/server/auth";
import { renderRecoveryEmail, renderVerificationEmail } from "@/lib/server/recovery/emails/render";
import { recoveryConfigured, recoveryEmailSchema } from "@/lib/server/recovery/recovery-config";
import {
  recoveryDigest,
  randomRecoveryCode,
  randomRecoveryToken,
} from "@/lib/server/recovery/recovery-tokens";
import { recoveryRateLimit } from "@/lib/server/recovery/recovery-rate-limit";
import { sendRecoveryMail } from "@/lib/server/recovery/recovery-mail";
import { getRequestExecutionContext } from "vinext/shims/request-context";
import type { HarkSignupMessage } from "@/lib/server/notifications/hark-signup";

const db = drizzle(env.DB);
const runtime = env as unknown as CloudflareEnv;
const unavailable = "Recovery email is not configured yet. Please try again later.";
async function currentUser() {
  return (await auth.api.getSession({ headers: await headers() }))?.user ?? null;
}
type RecoveryProof = { userId: string; sessionId: string; issuedAt: number; signature: string };
const REAUTH_WINDOW_MS = 5 * 60_000;

async function recoveryChangeSignature(
  userId: string,
  sessionId: string,
  email: string,
  issuedAt: number,
) {
  return recoveryDigest(`recovery-email-change:${userId}:${sessionId}:${email}:${issuedAt}`);
}

export async function prepareRecoveryEmailChange(input: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return { ok: false as const, error: "Sign in with a passkey first." };
  if (!recoveryConfigured()) return { ok: false as const, error: unavailable };
  const parsed = recoveryEmailSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false as const, error: "Enter a valid recovery email address." };
  const issuedAt = Date.now();
  return {
    ok: true as const,
    userId: session.user.id,
    sessionId: session.session.id,
    issuedAt,
    signature: await recoveryChangeSignature(
      session.user.id,
      session.session.id,
      parsed.data,
      issuedAt,
    ),
  };
}

function sameSignature(a: string, b: string) {
  if (!/^[a-f0-9]{64}$/.test(a) || !/^[a-f0-9]{64}$/.test(b)) return false;
  let difference = 0;
  for (let i = 0; i < 64; i++) difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return difference === 0;
}
export async function recoveryEmailStatus() {
  const user = await currentUser();
  if (!user) return { configured: false, email: null };
  const [row] = await db
    .select({ email: recoveryEmails.email })
    .from(recoveryEmails)
    .where(eq(recoveryEmails.userId, user.id))
    .limit(1);
  return { configured: recoveryConfigured(), email: row?.email ?? null };
}
export async function sendRecoveryVerification(
  input: string,
  proof: RecoveryProof,
): Promise<{ ok: boolean; error?: string }> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return { ok: false, error: "Sign in with a passkey first." };
  const user = session.user;
  if (!recoveryConfigured()) return { ok: false, error: unavailable };
  const parsed = recoveryEmailSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Enter a valid recovery email address." };
  const now = Date.now();
  const started = new Date(session.session.createdAt).getTime();
  if (
    !proof ||
    typeof proof.userId !== "string" ||
    typeof proof.sessionId !== "string" ||
    typeof proof.signature !== "string" ||
    !Number.isSafeInteger(proof.issuedAt) ||
    proof.userId !== user.id ||
    proof.sessionId === session.session.id ||
    proof.issuedAt > now ||
    now - proof.issuedAt > REAUTH_WINDOW_MS ||
    !Number.isFinite(started) ||
    started < proof.issuedAt - 1000 ||
    now - started > REAUTH_WINDOW_MS ||
    !sameSignature(
      proof.signature,
      await recoveryChangeSignature(proof.userId, proof.sessionId, parsed.data, proof.issuedAt),
    )
  )
    return { ok: false, error: "Verify your passkey and try again." };
  if (!(await recoveryRateLimit("setup", user.id, 5, 15 * 60_000)))
    return { ok: false, error: "Too many requests. Try again in 15 minutes." };
  const code = randomRecoveryCode();
  const codeHash = await recoveryDigest(`verify:${user.id}:${code}`);
  await db
    .insert(recoveryEmailChallenges)
    .values({
      userId: user.id,
      email: parsed.data,
      codeHash,
      expiresAt: Date.now() + 15 * 60_000,
      attempts: 0,
    })
    .onConflictDoUpdate({
      target: recoveryEmailChallenges.userId,
      set: { email: parsed.data, codeHash, expiresAt: Date.now() + 15 * 60_000, attempts: 0 },
    });
  let html: string;
  try {
    html = await renderVerificationEmail(code);
  } catch {
    console.error("Recovery email: verification template rendering failed");
    await db
      .delete(recoveryEmailChallenges)
      .where(
        and(
          eq(recoveryEmailChallenges.userId, user.id),
          eq(recoveryEmailChallenges.codeHash, codeHash),
        ),
      );
    return { ok: false, error: "Couldn’t send the verification email. Please try again." };
  }
  try {
    await sendRecoveryMail(
      parsed.data,
      "Confirm your Linkeh recovery email",
      `Your Linkeh recovery email verification code is ${code}.\n\nEnter this code in Linkeh within 15 minutes. If you didn't request it, you can ignore this email.`,
      html,
    );
    return { ok: true };
  } catch {
    await db
      .delete(recoveryEmailChallenges)
      .where(
        and(
          eq(recoveryEmailChallenges.userId, user.id),
          eq(recoveryEmailChallenges.codeHash, codeHash),
        ),
      );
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
  const [challenge] = await db
    .delete(recoveryEmailChallenges)
    .where(
      and(
        eq(recoveryEmailChallenges.userId, user.id),
        eq(recoveryEmailChallenges.codeHash, hash),
        gt(recoveryEmailChallenges.expiresAt, Date.now()),
        lt(recoveryEmailChallenges.attempts, 5),
      ),
    )
    .returning({ email: recoveryEmailChallenges.email });
  if (!challenge) {
    await db
      .update(recoveryEmailChallenges)
      .set({ attempts: sql`${recoveryEmailChallenges.attempts} + 1` })
      .where(
        and(eq(recoveryEmailChallenges.userId, user.id), lt(recoveryEmailChallenges.attempts, 5)),
      );
    return { ok: false, error: "That code is invalid or expired. Request a new one." };
  }
  try {
    const [existingRecoveryEmail] = await db
      .select({ userId: recoveryEmails.userId })
      .from(recoveryEmails)
      .where(eq(recoveryEmails.userId, user.id))
      .limit(1);
    const [saved] = await db.batch([
      db
        .insert(recoveryEmails)
        .select(
          db
            .select({
              userId: users.id,
              email: sql<string>`${challenge.email}`.as("email"),
              verifiedAt: sql<number>`${Date.now()}`.as("verifiedAt"),
            })
            .from(users)
            .where(
              and(
                eq(users.id, user.id),
                notExists(
                  db
                    .select({ userId: accountDeletions.userId })
                    .from(accountDeletions)
                    .where(eq(accountDeletions.userId, user.id)),
                ),
                notExists(
                  db
                    .select({ id: billingOrders.id })
                    .from(billingOrders)
                    .where(
                      and(
                        eq(billingOrders.userId, user.id),
                        inArray(billingOrders.state, ["creating", "open"]),
                      ),
                    ),
                ),
              ),
            ),
        )
        .onConflictDoUpdate({
          target: recoveryEmails.userId,
          set: { email: challenge.email, verifiedAt: sql`excluded.verified_at` },
        })
        .returning({ email: recoveryEmails.email }),
      db.delete(recoveryTokens).where(eq(recoveryTokens.userId, user.id)),
    ]);
    if (!saved.length)
      return {
        ok: false,
        error: "Finish any checkout or account deletion before changing your recovery email.",
      };
    if (!existingRecoveryEmail && !runtime.HARK_SIGNUP_QUEUE) {
      console.error("HARK_SIGNUP_QUEUE is missing; signup notification was not queued.");
    } else if (!existingRecoveryEmail) {
      try {
        const [account] = await db
          .select({ firstName: users.firstName, lastName: users.lastName })
          .from(users)
          .where(eq(users.id, user.id))
          .limit(1);
        const name = [account?.firstName, account?.lastName].filter(Boolean).join(" ").trim();
        const signupMessage: HarkSignupMessage = {
          type: "linkeh.user.signup",
          payload: { userId: user.id, name: name || "New creator" },
        };
        const enqueue = runtime.HARK_SIGNUP_QUEUE.send(signupMessage).catch((error) => {
          console.error("Could not enqueue new signup notification for Hark.", error);
        });
        const context = getRequestExecutionContext();
        if (context) context.waitUntil(enqueue);
        else await enqueue;
      } catch (error) {
        console.error("Could not prepare new signup notification for Hark.", error);
      }
    }
    return { ok: true, email: challenge.email };
  } catch {
    return { ok: false, error: "Couldn’t save that address. It may already be in use." };
  }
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
  const [account] = await db
    .select({ userId: recoveryEmails.userId })
    .from(recoveryEmails)
    .where(eq(recoveryEmails.email, email))
    .limit(1);
  if (!account) return { ok: true };
  const token = randomRecoveryToken();
  const hash = await recoveryDigest(`token:${token}`);
  await db.delete(recoveryTokens).where(lt(recoveryTokens.expiresAt, Date.now()));
  await db.insert(recoveryTokens).values({
    tokenHash: hash,
    userId: account.userId,
    email,
    expiresAt: Date.now() + 15 * 60_000,
  });
  const url = new URL("/recovery/restore", runtime.APP_URL);
  url.hash = token;
  let html: string;
  try {
    html = await renderRecoveryEmail(url.toString());
  } catch {
    console.error("Recovery email: recovery template rendering failed");
    await db.delete(recoveryTokens).where(eq(recoveryTokens.tokenHash, hash));
    return { ok: true };
  }
  try {
    await sendRecoveryMail(
      email,
      "Restore your Linkeh passkey",
      `Open this link to create a replacement passkey for your Linkeh account:\n\n${url}\n\nThe link expires in 15 minutes and can be used once. If you didn't request it, you can ignore this email.`,
      html,
    );
  } catch {
    await db.delete(recoveryTokens).where(eq(recoveryTokens.tokenHash, hash));
  }
  return { ok: true };
}
