import { env } from "cloudflare:workers";
import { and, desc, eq, gt, isNull, like, notExists, notInArray, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  accountDeletions,
  billingAccounts,
  customDomains,
  profiles,
  recoveryEmails,
  trialGrants,
  users,
} from "@/db/schema";
import { requireAdmin } from "@/lib/server/admin/authorization";
import { adminUserIds } from "@/lib/server/admin/access";

const db = drizzle(env.DB);
export type SubscriberFilter = "all" | "subscribed" | "trial" | "free";

function adminResult(form: FormData, result: string): never {
  const query = String(form.get("q") ?? "")
    .trim()
    .slice(0, 100);
  const filter = String(form.get("filter") ?? "all");
  const rawPage = Number(form.get("page") ?? 0);
  const page = Number.isSafeInteger(rawPage) ? Math.max(0, Math.min(10000, rawPage)) : 0;
  const params = new URLSearchParams({ result });
  if (query) params.set("q", query);
  if (["subscribed", "trial", "free"].includes(filter)) params.set("filter", filter);
  if (page) params.set("page", String(page));
  redirect(`/dashboard/admin?${params}`);
}
export async function grantTrial(form: FormData) {
  const admin = await requireAdmin();
  const userId = String(form.get("userId") ?? "");
  if (!userId || userId.length > 128) adminResult(form, "invalid");
  const daysValue = String(form.get("days") ?? "14");
  const days = Number(daysValue);
  if (!/^\d+$/.test(daysValue) || !Number.isSafeInteger(days) || days < 1 || days > 365)
    adminResult(form, "invalid_duration");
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
  adminResult(form, grant ? "granted" : "unchanged");
}
export async function revokeTrial(form: FormData) {
  const admin = await requireAdmin();
  const userId = String(form.get("userId") ?? "");
  if (!userId || userId.length > 128) adminResult(form, "invalid");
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
  adminResult(form, updated.length ? "revoked" : "unchanged");
}

export async function refreshSubscriber(form: FormData) {
  await requireAdmin();
  const userId = String(form.get("userId") ?? "");
  if (!userId || userId.length > 128) adminResult(form, "invalid");
  const [account] = await db
    .select({ customer: billingAccounts.stripeCustomerId })
    .from(billingAccounts)
    .where(eq(billingAccounts.userId, userId))
    .limit(1);
  if (!account) adminResult(form, "invalid");
  let refreshed = false;
  try {
    const { syncCustomer } = await import("@/lib/server/billing/billing-accounts");
    await syncCustomer(account.customer);
    refreshed = true;
  } catch (error) {
    console.error("Unable to refresh subscription", error);
  }
  revalidatePath("/dashboard/admin");
  adminResult(form, refreshed ? "refreshed" : "refresh_failed");
}

export async function listSubscribers(
  query: string,
  page: number,
  filter: SubscriberFilter = "all",
) {
  await requireAdmin();
  const now = Date.now();
  const hasTrial = sql`exists (select 1 from ${trialGrants} where ${trialGrants.userId} = ${users.id} and ${trialGrants.revokedAt} is null and ${trialGrants.expiresAt} > ${now})`;
  const subscribed = sql`coalesce(${billingAccounts.status} in ('active', 'trialing'), 0)`;
  const admins = adminUserIds();
  const rows = await db
    .select({
      id: users.id,
      firstName: users.firstName,
      lastName: users.lastName,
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
      >`(select case when actor.id is null then null else coalesce(nullif(trim(actor.first_name || ' ' || actor.last_name), ''),
          (select coalesce(nullif(case when json_valid(d.draft_json) then json_extract(d.draft_json, '$.profile.displayName') end, ''), '@' || p.username)
           from profiles p left join profile_documents d on d.profile_id = p.id
           where p.owner_id = actor.id order by p.created_at, p.id limit 1),
          nullif(actor.name, ''), 'Administrator') end
        from trial_grants g left join user actor on actor.id = g.granted_by
        where g.user_id = ${users.id} order by g.granted_at desc, g.id desc limit 1)`,
      lastRevokedAt: sql<
        number | null
      >`(select revoked_at from trial_grants where user_id = ${users.id} order by granted_at desc, id desc limit 1)`,
      lastRevokedBy: sql<
        string | null
      >`(select case when actor.id is null then null else coalesce(nullif(trim(actor.first_name || ' ' || actor.last_name), ''),
          (select coalesce(nullif(case when json_valid(d.draft_json) then json_extract(d.draft_json, '$.profile.displayName') end, ''), '@' || p.username)
           from profiles p left join profile_documents d on d.profile_id = p.id
           where p.owner_id = actor.id order by p.created_at, p.id limit 1),
          nullif(actor.name, ''), 'Administrator') end
        from trial_grants g left join user actor on actor.id = g.revoked_by
        where g.user_id = ${users.id} order by g.granted_at desc, g.id desc limit 1)`,
      username: sql<
        string | null
      >`(select username from profiles where owner_id = ${users.id} order by created_at, id limit 1)`,
      profileCount: sql<number>`(select count(*) from profiles where owner_id = ${users.id})`,
    })
    .from(users)
    .leftJoin(recoveryEmails, eq(recoveryEmails.userId, users.id))
    .leftJoin(billingAccounts, eq(billingAccounts.userId, users.id))
    .where(
      and(
        query
          ? or(
              eq(users.id, query),
              like(users.name, `%${query.replace(/[%_\\]/g, "")}%`),
              like(recoveryEmails.email, `%${query.replace(/[%_\\]/g, "")}%`),
              sql`exists (select 1 from ${profiles} where ${profiles.ownerId} = ${users.id} and ${profiles.username} like ${`%${query.replace(/^@/, "").replace(/[%_\\]/g, "")}%`})`,
              sql`exists (select 1 from ${customDomains} inner join ${profiles} on ${customDomains.profileId} = ${profiles.id} where ${profiles.ownerId} = ${users.id} and ${customDomains.hostname} like ${`%${query.replace(/[%_\\]/g, "")}%`})`,
            )
          : undefined,
        filter === "subscribed"
          ? subscribed
          : filter === "trial"
            ? hasTrial
            : filter === "free"
              ? and(
                  sql`not ${subscribed} and not ${hasTrial}`,
                  admins.length ? notInArray(users.id, admins) : undefined,
                )
              : undefined,
      ),
    )
    .orderBy(desc(users.createdAt), desc(users.id))
    .limit(51)
    .offset(page * 50);
  return rows;
}

export async function subscriberCounts() {
  await requireAdmin();
  const now = Date.now();
  const [counts] = await db
    .select({
      accounts: sql<number>`count(*)`,
      subscribed: sql<number>`coalesce(sum(case when ${billingAccounts.status} in ('active', 'trialing') then 1 else 0 end), 0)`,
      trial: sql<number>`coalesce(sum(case when exists (select 1 from ${trialGrants} where ${trialGrants.userId} = ${users.id} and ${trialGrants.revokedAt} is null and ${trialGrants.expiresAt} > ${now}) then 1 else 0 end), 0)`,
    })
    .from(users)
    .leftJoin(billingAccounts, eq(billingAccounts.userId, users.id));
  return counts;
}
