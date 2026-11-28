"use server";

import { env } from "cloudflare:workers";
import { and, eq, gt, isNull, notExists, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { accountDeletions, billingAccounts, trialGrants, users } from "@/db/schema";
import { requireAdmin } from "@/lib/server/admin";

const db = drizzle(env.DB);
const trialLength = 14 * 24 * 60 * 60 * 1000;
export async function grantTrial(form: FormData) {
  const admin = await requireAdmin();
  const userId = String(form.get("userId") ?? "");
  if (!userId || userId.length > 128) redirect("/dashboard/admin?result=invalid");
  const now = Date.now();
  const [grant] = await db
    .insert(trialGrants)
    .select(
      db
        .select({
          id: sql<string>`${crypto.randomUUID()}`.as("id"),
          userId: users.id,
          grantedBy: sql<string>`${admin.id}`.as("grantedBy"),
          grantedAt: sql<number>`${now}`.as("grantedAt"),
          expiresAt: sql<number>`${now + trialLength}`.as("expiresAt"),
          revokedAt: sql<number | null>`null`.as("revokedAt"),
          revokedBy: sql<string | null>`null`.as("revokedBy"),
        })
        .from(users)
        .where(
          and(
            eq(users.id, userId),
            notExists(
              db
                .select({ id: trialGrants.id })
                .from(trialGrants)
                .where(
                  and(
                    eq(trialGrants.userId, users.id),
                    isNull(trialGrants.revokedAt),
                    gt(trialGrants.expiresAt, now),
                  ),
                ),
            ),
            notExists(
              db
                .select({ userId: accountDeletions.userId })
                .from(accountDeletions)
                .where(eq(accountDeletions.userId, users.id)),
            ),
          ),
        ),
    )
    .returning({ id: trialGrants.id });
  revalidatePath("/dashboard/admin");
  redirect(`/dashboard/admin?result=${grant ? "granted" : "unchanged"}`);
}
export async function revokeTrial(form: FormData) {
  const admin = await requireAdmin();
  const userId = String(form.get("userId") ?? "");
  if (!userId || userId.length > 128) redirect("/dashboard/admin?result=invalid");
  const now = Date.now();
  const updated = await db
    .update(trialGrants)
    .set({ revokedAt: now, revokedBy: admin.id })
    .where(
      and(
        eq(trialGrants.userId, userId),
        isNull(trialGrants.revokedAt),
        gt(trialGrants.expiresAt, now),
      ),
    )
    .returning({ id: trialGrants.id });
  revalidatePath("/dashboard/admin");
  redirect(`/dashboard/admin?result=${updated.length ? "revoked" : "unchanged"}`);
}

export async function refreshSubscriber(form: FormData) {
  await requireAdmin();
  const userId = String(form.get("userId") ?? "");
  if (!userId || userId.length > 128) redirect("/dashboard/admin?result=invalid");
  const [account] = await db
    .select({ customer: billingAccounts.stripeCustomerId })
    .from(billingAccounts)
    .where(eq(billingAccounts.userId, userId))
    .limit(1);
  if (!account) redirect("/dashboard/admin?result=invalid");
  let refreshed = false;
  try {
    const { syncCustomer } = await import("@/lib/server/billing");
    await syncCustomer(account.customer);
    refreshed = true;
  } catch (error) {
    console.error("Unable to refresh subscription", error);
  }
  revalidatePath("/dashboard/admin");
  redirect(`/dashboard/admin?result=${refreshed ? "refreshed" : "refresh_failed"}`);
}
