import { cache } from "react";
import { env } from "cloudflare:workers";
import { and, eq, gt, isNull, max, exists, inArray, or } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { billingAccounts, profiles, trialGrants } from "@/db/schema";
import { adminUserIds, isAdmin } from "@/lib/server/admin/access";
import { getBillingAccount } from "./billing-accounts";

const db = drizzle(env.DB);

const paidStatuses = ["active", "trialing"];

function currentTrial(now: number) {
  return and(isNull(trialGrants.revokedAt), gt(trialGrants.expiresAt, now));
}

// Evaluate public routing and entitlement in the same database snapshot.
export function profileHasPaidAccess() {
  return or(
    inArray(profiles.ownerId, adminUserIds()),
    exists(
      db
        .select({ id: billingAccounts.userId })
        .from(billingAccounts)
        .where(
          and(
            eq(billingAccounts.userId, profiles.ownerId),
            inArray(billingAccounts.status, paidStatuses),
          ),
        ),
    ),
    exists(
      db
        .select({ id: trialGrants.id })
        .from(trialGrants)
        .where(and(eq(trialGrants.userId, profiles.ownerId), currentTrial(Date.now()))),
    ),
  );
}

export const getAccess = cache(async function getAccess(userId: string) {
  const [account, [trial]] = await Promise.all([
    getBillingAccount(userId),
    db
      .select({ expiresAt: max(trialGrants.expiresAt) })
      .from(trialGrants)
      .where(and(eq(trialGrants.userId, userId), currentTrial(Date.now()))),
  ]);
  const subscribed = paidStatuses.includes(account?.status ?? "");
  const admin = isAdmin(userId);
  return {
    account,
    subscribed,
    admin,
    trialExpiresAt: trial?.expiresAt ?? null,
    allowed: admin || subscribed || Boolean(trial?.expiresAt),
  };
});
export async function hasPaidAccess(userId: string) {
  return (await getAccess(userId)).allowed;
}
export async function requirePaidAccess(userId: string) {
  if (!(await hasPaidAccess(userId))) {
    const { redirect } = await import("next/navigation");
    redirect("/dashboard/billing?upgrade=1");
  }
}
