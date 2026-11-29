import { env } from "cloudflare:workers";
import { and, desc, eq, gt, isNull, like, notExists, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  accountDeletions,
  billingAccounts,
  profiles,
  recoveryEmails,
  trialGrants,
  users,
} from "@/db/schema";
import { requireAdmin } from "@/lib/server/admin";

const db = drizzle(env.DB);
export async function grantTrial(form: FormData) {
  const admin = await requireAdmin();
  const userId = String(form.get("userId") ?? "");
  if (!userId || userId.length > 128) redirect("/dashboard/admin?result=invalid");
  const daysValue = String(form.get("days") ?? "14");
  const days = Number(daysValue);
  if (!/^\d+$/.test(daysValue) || !Number.isSafeInteger(days) || days < 1 || days > 365)
    redirect("/dashboard/admin?result=invalid_duration");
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
          expiresAt:
            sql<number>`max(${now}, coalesce((select max(expires_at) from trial_grants where user_id = ${users.id} and revoked_at is null and expires_at > ${now}), ${now})) + ${days * 86400000}`.as(
              "expiresAt",
            ),
          revokedAt: sql<number | null>`null`.as("revokedAt"),
          revokedBy: sql<string | null>`null`.as("revokedBy"),
        })
        .from(users)
        .where(
          and(
            eq(users.id, userId),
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

export async function listSubscribers(query: string, page: number) {
  await requireAdmin();
  const rows = await db
    .select({
      id: users.id,
      createdAt: users.createdAt,
      email: recoveryEmails.email,
      stripeCustomerId: billingAccounts.stripeCustomerId,
      subscriptionStatus: billingAccounts.status,
      trialExpiresAt: sql<
        number | null
      >`(select max(expires_at) from trial_grants where user_id = ${users.id} and revoked_at is null and expires_at > ${Date.now()})`,
      lastGrantedAt: sql<
        number | null
      >`(select granted_at from trial_grants where user_id = ${users.id} order by granted_at desc, id desc limit 1)`,
      lastGrantedBy: sql<
        string | null
      >`(select granted_by from trial_grants where user_id = ${users.id} order by granted_at desc, id desc limit 1)`,
      lastRevokedAt: sql<
        number | null
      >`(select revoked_at from trial_grants where user_id = ${users.id} order by granted_at desc, id desc limit 1)`,
      lastRevokedBy: sql<
        string | null
      >`(select revoked_by from trial_grants where user_id = ${users.id} order by granted_at desc, id desc limit 1)`,
      username: sql<
        string | null
      >`(select username from profiles where owner_id = ${users.id} order by created_at, id limit 1)`,
      profileCount: sql<number>`(select count(*) from profiles where owner_id = ${users.id})`,
    })
    .from(users)
    .leftJoin(recoveryEmails, eq(recoveryEmails.userId, users.id))
    .leftJoin(billingAccounts, eq(billingAccounts.userId, users.id))
    .where(
      query
        ? or(
            eq(users.id, query),
            like(recoveryEmails.email, `%${query.replace(/[%_\\]/g, "")}%`),
            sql`exists (select 1 from ${profiles} where ${profiles.ownerId} = ${users.id} and ${profiles.username} like ${`%${query.replace(/^@/, "").replace(/[%_\\]/g, "")}%`})`,
          )
        : undefined,
    )
    .orderBy(desc(users.createdAt), desc(users.id))
    .limit(51)
    .offset(page * 50);
  return rows;
}
