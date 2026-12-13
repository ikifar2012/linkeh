import { env } from "cloudflare:workers";
import { and, eq, gt, lt, like } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { z } from "zod";
import { users, recoveryEmails, verifications } from "@/db/schema";
import {
  recoveryDigest,
  randomRecoveryToken,
  randomRecoveryCode,
} from "../recovery/recovery-tokens";
import { recoveryEmailSchema } from "../recovery/recovery-config";
import { recoveryRateLimit } from "../recovery/recovery-rate-limit";
import { sendRecoveryMail } from "../recovery/recovery-mail";
import { renderVerificationEmail } from "../recovery/emails/render";
import { notifySignup } from "../notifications/notify-signup";

const db = drizzle(env.DB);
const secure = env.APP_URL.startsWith("https://");
export const SIGNUP_COOKIE = secure ? "__Host-linkeh-signup" : "linkeh-signup";
export const signupCookieOptions = {
  httpOnly: true,
  sameSite: "strict",
  secure,
  path: "/",
} as const;
const minutes = 60_000;
const field = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[^\p{Cc}\p{Cf}]+$/u);
export const signupDetails = z.object({
  firstName: field,
  lastName: field,
  email: recoveryEmailSchema,
  passkeyName: field,
});
export const passkeyLabel = field;
type Details = z.infer<typeof signupDetails>;
const identifier = async (stage: "pending" | "verified", secret: string) =>
  `signup:${stage}:${await recoveryDigest(secret)}`;

export async function sendSignupCode(details: Details, ip: string) {
  const [ipAllowed, emailAllowed] = await Promise.all([
    recoveryRateLimit("signup-ip", ip, 15, 60 * minutes),
    recoveryRateLimit("signup-email", details.email, 4, 60 * minutes),
  ]);
  if (!ipAllowed || !emailAllowed) return null;
  const code = randomRecoveryCode();
  const secret = randomRecoveryToken();
  const now = new Date();
  const recordId = crypto.randomUUID();
  await db.batch([
    db
      .delete(verifications)
      .where(and(like(verifications.identifier, "signup:%"), lt(verifications.expiresAt, now))),
    db
      .insert(verifications)
      .values({
        id: recordId,
        identifier: await identifier("pending", secret),
        value: JSON.stringify({
          ...details,
          digest: await recoveryDigest(`signup-code:${secret}:${code}`),
        }),
        createdAt: now,
        updatedAt: now,
        expiresAt: new Date(+now + 15 * minutes),
      }),
  ]);
  try {
    await sendRecoveryMail(
      details.email,
      "Verify your email for Linkeh",
      `Your Linkeh verification code is ${code}. Enter it within 15 minutes. If you didn't request it, ignore this email.`,
      renderVerificationEmail(code),
    );
  } catch {
    await db.delete(verifications).where(eq(verifications.id, recordId));
    throw new Error("Signup delivery failed");
  }
  return secret;
}

export async function verifySignupCode(secret: string, code: string) {
  if (!/^[a-f0-9]{64}$/.test(secret) || !/^\d{8}$/.test(code)) return null;
  const key = await identifier("pending", secret);
  if (!(await recoveryRateLimit("signup-attempt", key, 5, 15 * minutes))) return null;
  const digest = await recoveryDigest(`signup-code:${secret}:${code}`);
  const [row] = await db
    .select()
    .from(verifications)
    .where(and(eq(verifications.identifier, key), gt(verifications.expiresAt, new Date())))
    .limit(1);
  if (!row) return null;
  const pending = JSON.parse(row.value);
  if (pending.digest !== digest) return null;
  const details = signupDetails.parse(pending);
  const [existing] = await db
    .select({ id: recoveryEmails.userId })
    .from(recoveryEmails)
    .where(eq(recoveryEmails.email, details.email))
    .limit(1);
  if (existing) return { existing: true } as const;
  const ticket = randomRecoveryToken();
  // Rotate the browser secret and transition once, even for simultaneous submissions.
  const [verified] = await db
    .update(verifications)
    .set({
      identifier: await identifier("verified", ticket),
      value: JSON.stringify(details),
      expiresAt: new Date(Date.now() + 10 * minutes),
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(verifications.id, row.id),
        eq(verifications.identifier, key),
        gt(verifications.expiresAt, new Date()),
      ),
    )
    .returning({ id: verifications.id });
  return verified ? ({ existing: false, ticket, details, id: verified.id } as const) : null;
}

export async function registrationDetails(ticket: string | null | undefined) {
  if (!ticket || !/^[a-f0-9]{64}$/.test(ticket)) return null;
  const [row] = await db
    .select()
    .from(verifications)
    .where(
      and(
        eq(verifications.identifier, await identifier("verified", ticket)),
        gt(verifications.expiresAt, new Date()),
      ),
    )
    .limit(1);
  return row ? { id: row.id, ...signupDetails.parse(JSON.parse(row.value)) } : null;
}

export async function completeSignup(ticket: string, userId: string) {
  const [row] = await db
    .delete(verifications)
    .where(
      and(
        eq(verifications.id, userId),
        eq(verifications.identifier, await identifier("verified", ticket)),
        gt(verifications.expiresAt, new Date()),
      ),
    )
    .returning({ value: verifications.value });
  if (!row) return null;
  const { firstName, lastName, email, passkeyName } = signupDetails.parse(JSON.parse(row.value));
  const name = `${firstName} ${lastName}`;
  const now = new Date();
  // Preserve the private recovery address separately from the auth identity.
  await db.batch([
    db
      .insert(users)
      .values({
        id: userId,
        name,
        firstName,
        lastName,
        email: `${crypto.randomUUID()}@passkey.invalid`,
        emailVerified: false,
        createdAt: now,
        updatedAt: now,
      }),
    db.insert(recoveryEmails).values({ userId, email, verifiedAt: +now }),
  ]);
  await notifySignup(userId, name);
  return { userId, name: passkeyName };
}
