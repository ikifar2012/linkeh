import { ownedProfileExists } from "@/lib/server/profile/ownership";
import { headers } from "next/headers";
import { and, desc, eq, exists, gt, inArray, lt, ne, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { drizzle } from "drizzle-orm/d1";
import { env } from "cloudflare:workers";
import { auth } from "@/lib/server/auth";
import {
  analyticsEvents,
  assetUploadLeases,
  billingAccounts,
  customDomains,
  passkeys,
  profiles,
  sessions,
  shortLinkClicks,
  shortLinks,
  users,
  verifications,
} from "@/db/schema";

export async function listActiveSessions() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return { ok: false as const, error: "Sign in to view active sessions." };
  const db = drizzle((env as unknown as CloudflareEnv).DB);
  const active = await db
    .select({
      id: sessions.id,
      userAgent: sessions.userAgent,
      createdAt: sessions.createdAt,
      expiresAt: sessions.expiresAt,
    })
    .from(sessions)
    .where(and(eq(sessions.userId, session.user.id), gt(sessions.expiresAt, new Date())))
    .orderBy(desc(sessions.createdAt));
  return { ok: true as const, sessions: active };
}

export async function removePasskey(
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return { ok: false, error: "Sign in to manage your passkeys." };
  if (typeof id !== "string" || !id || id.length > 128)
    return { ok: false, error: "That passkey could not be found." };
  const db = drizzle((env as unknown as CloudflareEnv).DB);
  const otherPasskey = alias(passkeys, "other_passkey");
  const deleted = await db
    .delete(passkeys)
    .where(
      and(
        eq(passkeys.id, id),
        eq(passkeys.userId, session.user.id),
        exists(
          db
            .select({ id: otherPasskey.id })
            .from(otherPasskey)
            .where(and(eq(otherPasskey.userId, session.user.id), ne(otherPasskey.id, id))),
        ),
      ),
    )
    .returning({ id: passkeys.id });
  if (!deleted.length)
    return {
      ok: false,
      error: "Couldn’t remove this passkey. Keep at least one passkey and refresh the page.",
    };
  return { ok: true };
}

const DELETE_WINDOW_MS = 5 * 60_000;

/** Sign the pre-reauth session so a different account cannot be deleted accidentally. */
async function deletionProof(userId: string, sessionId: string, issuedAt: number) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode((env as unknown as CloudflareEnv).BETTER_AUTH_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const value = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`delete-account:${userId}:${sessionId}:${issuedAt}`),
  );
  return Array.from(new Uint8Array(value), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
function equalProof(a: string, b: string) {
  if (!/^[a-f0-9]{64}$/.test(a) || !/^[a-f0-9]{64}$/.test(b)) return false;
  let difference = 0;
  for (let i = 0; i < 64; i++) difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return difference === 0;
}
export async function prepareAccountDeletion() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return { ok: false as const, error: "Sign in to manage your account." };
  const [domain] = await drizzle(env.DB)
    .select({ hostname: customDomains.hostname })
    .from(customDomains)
    .innerJoin(profiles, eq(profiles.id, customDomains.profileId))
    .where(eq(profiles.ownerId, session.user.id))
    .limit(1);
  if (domain)
    return {
      ok: false as const,
      error:
        "Remove your custom domains in Domains before deleting your account. This disconnects them from Linkeh.",
    };
  const issuedAt = Date.now();
  return {
    ok: true as const,
    userId: session.user.id,
    sessionId: session.session.id,
    issuedAt,
    proof: await deletionProof(session.user.id, session.session.id, issuedAt),
  };
}
export async function deleteAccount(input: {
  userId: string;
  sessionId: string;
  issuedAt: number;
  proof: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (
    !session?.user ||
    !input ||
    typeof input.userId !== "string" ||
    typeof input.sessionId !== "string" ||
    typeof input.proof !== "string" ||
    !Number.isSafeInteger(input.issuedAt)
  )
    return { ok: false, error: "Sign in and try again." };
  const now = Date.now();
  const started = new Date(session.session.createdAt).getTime();
  if (
    !Number.isFinite(started) ||
    input.userId !== session.user.id ||
    input.sessionId === session.session.id ||
    input.issuedAt > now ||
    now - input.issuedAt > DELETE_WINDOW_MS ||
    started < input.issuedAt - 1000 ||
    now - started > DELETE_WINDOW_MS ||
    !equalProof(input.proof, await deletionProof(input.userId, input.sessionId, input.issuedAt))
  )
    return { ok: false, error: "Verify with a passkey for this account and try again." };
  const billingIsClear = async () => {
    const [billing] = await drizzle(env.DB)
      .select({ stripeCustomerId: billingAccounts.stripeCustomerId })
      .from(billingAccounts)
      .where(eq(billingAccounts.userId, input.userId))
      .limit(1);
    if (billing) {
      try {
        const { stripeClient } = await import("@/lib/server/billing/stripe-client");
        const stripe = stripeClient();
        for await (const subscription of stripe.subscriptions.list({
          customer: billing.stripeCustomerId,
          status: "all",
          limit: 100,
        })) {
          if (!["canceled", "incomplete_expired"].includes(subscription.status)) return false;
        }
        const sessions = await stripe.checkout.sessions.list({
          customer: billing.stripeCustomerId,
          status: "open",
          limit: 1,
        });
        if (sessions.data.length) return false;
      } catch {
        return false;
      }
    }
    return true;
  };
  const { pendingOrder, reconcileOrder } = await import("@/lib/server/billing/checkout");
  try {
    const pending = await pendingOrder(input.userId);
    if (pending) await reconcileOrder(pending);
    if (await pendingOrder(input.userId))
      return {
        ok: false,
        error: "Finish or expire your open checkout before deleting your account.",
      };
    if (!(await billingIsClear()))
      return {
        ok: false,
        error:
          "Cancel your subscription and finish or expire any open checkout before deleting your account. Manage billing from the Billing page.",
      };
  } catch {
    return { ok: false, error: "Could not verify your billing status. Please try again later." };
  }
  // Serialize against domain creation before starting irreversible cleanup.
  const db = drizzle(env.DB);
  const locked = await db.get(sql`INSERT INTO account_deletions (user_id, requested_at)
    SELECT ${input.userId}, ${now} WHERE EXISTS (SELECT 1 FROM user WHERE id = ${input.userId})
    AND NOT EXISTS (SELECT 1 FROM custom_domains d JOIN profiles p ON p.id = d.profile_id WHERE p.owner_id = ${input.userId})
    AND NOT EXISTS (SELECT 1 FROM billing_orders WHERE user_id = ${input.userId} AND state IN ('creating', 'open'))
    ON CONFLICT(user_id) DO UPDATE SET requested_at = excluded.requested_at RETURNING user_id`);
  if (!locked)
    return {
      ok: false,
      error: "Remove your custom domains and finish any checkout before deleting your account.",
    };
  // The lock prevents new checkout reservations while Stripe is rechecked.
  if (!(await billingIsClear()))
    return {
      ok: false,
      error:
        "Billing changed during deletion. Resolve your subscription in Billing, then retry deletion.",
    };
  // Preserve the verified address on the retained Stripe customer before deleting the account.
  try {
    const [billing] = await drizzle(env.DB)
      .select({ customer: billingAccounts.stripeCustomerId })
      .from(billingAccounts)
      .where(eq(billingAccounts.userId, input.userId))
      .limit(1);
    if (billing) {
      const { verifiedBillingEmail } = await import("@/lib/server/billing/checkout");
      const email = await verifiedBillingEmail(input.userId);
      if (!email) throw new Error("Verified billing email is missing");
      const { stripeClient } = await import("@/lib/server/billing/stripe-client");
      await stripeClient().customers.update(billing.customer, {
        email,
        metadata: { linkeh_user_id: input.userId, linkeh: "1" },
      });
    }
  } catch (error) {
    console.error("Could not reconcile billing before account deletion", error);
    return { ok: false, error: "Could not verify your billing details. Please retry deletion." };
  }
  try {
    // Expire abandoned leases only after a generous window; a live upload must finish first.
    await db
      .delete(assetUploadLeases)
      .where(
        and(
          eq(assetUploadLeases.userId, input.userId),
          lt(assetUploadLeases.startedAt, now - 24 * 3600_000),
        ),
      );
    const [upload] = await db
      .select({ id: assetUploadLeases.id })
      .from(assetUploadLeases)
      .where(eq(assetUploadLeases.userId, input.userId))
      .limit(1);
    if (upload)
      return {
        ok: false,
        error: "An image upload is still finishing. Wait a moment, then retry deletion.",
      };
    let cursor: string | undefined;
    do {
      const page = await env.MEDIA.list({
        prefix: "profiles/",
        include: ["customMetadata"],
        limit: 1000,
        cursor,
      });
      const owned = page.objects
        .filter((object) => object.customMetadata?.owner === input.userId)
        .map((object) => object.key);
      if (owned.length) await env.MEDIA.delete(owned);
      cursor = page.truncated ? page.cursor : undefined;
    } while (cursor);
    // Refuse the final deletion if a domain was connected concurrently.
    const guards = sql`EXISTS (SELECT 1 FROM user WHERE id = ${input.userId}) AND NOT EXISTS
      (SELECT 1 FROM custom_domains d JOIN profiles p ON p.id = d.profile_id WHERE p.owner_id = ${input.userId})
      AND NOT EXISTS (SELECT 1 FROM asset_upload_leases WHERE user_id = ${input.userId})`;
    const [, removed] = await db.batch([
      db
        .delete(verifications)
        .where(
          and(
            sql`json_extract(CASE WHEN json_valid(${verifications.value}) THEN ${verifications.value} ELSE '{}' END, '$.userData.id') = ${input.userId}`,
            guards,
          ),
        ),
      db
        .delete(users)
        .where(and(eq(users.id, input.userId), guards))
        .returning({ id: users.id }),
    ]);
    if (!removed.length)
      return {
        ok: false,
        error:
          "Remove your custom domains in Domains, then retry deletion. Image uploads are paused until deletion completes.",
      };
    return { ok: true };
  } catch (error) {
    console.error("Account deletion cleanup failed", error);
    return {
      ok: false,
      error:
        "Deletion couldn’t finish. Some images may already be removed and uploads are paused. Please retry.",
    };
  }
}

export async function analyticsPrivacySetting() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return null;
  const { getSelectedProfile } = await import("@/lib/server/profile/selection");
  const profile = await getSelectedProfile(session.user.id);
  return profile ? { enabled: profile.analyticsEnabled, username: profile.username } : null;
}
export async function setAnalyticsPrivacy(enabled: boolean) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || typeof enabled !== "boolean") return { ok: false };
  const { getSelectedProfile } = await import("@/lib/server/profile/selection");
  const profile = await getSelectedProfile(session.user.id);
  if (!profile) return { ok: false };
  await drizzle(env.DB)
    .update(profiles)
    .set({ analyticsEnabled: enabled })
    .where(and(eq(profiles.id, profile.id), eq(profiles.ownerId, session.user.id)));
  const { revalidatePath } = await import("next/cache");
  revalidatePath("/", "layout");
  return { ok: true };
}
export async function clearAnalyticsData() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return { ok: false };
  const { getSelectedProfile } = await import("@/lib/server/profile/selection");
  const profile = await getSelectedProfile(session.user.id);
  if (!profile) return { ok: false };
  const db = drizzle(env.DB);
  await db.batch([
    db
      .delete(analyticsEvents)
      .where(
        and(
          eq(analyticsEvents.profileId, profile.id),
          ownedProfileExists(session.user.id, profile.id),
        ),
      ),
    db.delete(shortLinkClicks).where(
      inArray(
        shortLinkClicks.shortLinkId,
        db
          .select({ id: shortLinks.id })
          .from(shortLinks)
          .where(
            and(
              eq(shortLinks.profileId, profile.id),
              ownedProfileExists(session.user.id, profile.id),
            ),
          ),
      ),
    ),
  ]);
  return { ok: true };
}
