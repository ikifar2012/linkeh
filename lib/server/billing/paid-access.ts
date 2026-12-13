import { env } from "cloudflare:workers";
import { and, eq, gt, isNull, max } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { trialGrants } from "@/db/schema";
import { isAdmin } from "@/lib/server/admin/access";
import { getBillingAccount } from "./billing-accounts";

const db = drizzle(env.DB);

export async function getAccess(userId: string) {
  const [account, [trial]] = await Promise.all([
    getBillingAccount(userId),
    db
      .select({ expiresAt: max(trialGrants.expiresAt) })
      .from(trialGrants)
      .where(
        and(
          eq(trialGrants.userId, userId),
          isNull(trialGrants.revokedAt),
          gt(trialGrants.expiresAt, Date.now()),
        ),
      ),
  ]);
  const subscribed = account?.status === "active" || account?.status === "trialing";
  const admin = isAdmin(userId);
  return {
    account,
    subscribed,
    admin,
    trialExpiresAt: trial?.expiresAt ?? null,
    allowed: admin || subscribed || Boolean(trial?.expiresAt),
  };
}
export async function hasPaidAccess(userId: string) {
  return (await getAccess(userId)).allowed;
}
export async function requirePaidAccess(userId: string) {
  if (!(await hasPaidAccess(userId))) {
    const { redirect } = await import("next/navigation");
    redirect("/dashboard/billing?upgrade=1");
  }
}
