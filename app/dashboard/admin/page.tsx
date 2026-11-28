import { env } from "cloudflare:workers";
import { desc, eq, like, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { billingAccounts, profiles, recoveryEmails, users } from "@/db/schema";
import { requireAdmin } from "@/lib/server/admin";
import { grantTrial, refreshSubscriber, revokeTrial } from "./actions";

export const dynamic = "force-dynamic";

const db = drizzle(env.DB);
const date = (time: number) =>
  new Intl.DateTimeFormat("en-CA", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(time));
const messages: Record<string, string> = {
  granted: "Free trial granted for 14 days. No payment method is required.",
  revoked: "Free trial revoked. Any paid subscription remains active.",
  unchanged: "No change was made. The account may already have an active trial or be unavailable.",
  invalid: "Account not found.",
  refreshed: "Subscription status refreshed from Stripe.",
  refresh_failed: "Could not refresh the subscription. Check Stripe configuration and try again.",
};
export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; result?: string; page?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const page = Math.max(0, Math.min(10000, Number.parseInt(params.page ?? "0", 10) || 0));
  const rows = await db
    .select({
      id: users.id,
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
    })
    .from(users)
    .leftJoin(recoveryEmails, eq(recoveryEmails.userId, users.id))
    .leftJoin(billingAccounts, eq(billingAccounts.userId, users.id))
    .where(
      query
        ? or(
            eq(users.id, query),
            like(recoveryEmails.email, `%${query.replace(/[%_\\]/g, "")}%`),
            sql`exists (select 1 from ${profiles} where ${profiles.ownerId} = ${users.id} and ${profiles.username} = ${query})`,
          )
        : undefined,
    )
    .orderBy(desc(users.createdAt), desc(users.id))
    .limit(51)
    .offset(page * 50);
  const visible = rows.slice(0, 50);
  const stripePrefix = (env as unknown as CloudflareEnv).STRIPE_SECRET_KEY?.match(
    /^(?:sk|rk)_test_/,
  )
    ? "https://dashboard.stripe.com/test/customers/"
    : "https://dashboard.stripe.com/customers/";
  const pageUrl = (index: number) =>
    `/dashboard/admin?${new URLSearchParams({ ...(query ? { q: query } : {}), page: String(index) })}`;
  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <header className="border-b border-line pb-6">
        <p className="text-sm text-muted-foreground">Administration</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-[-.04em]">Subscribers and support</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
          Find an account, review its billing status, or grant a 14-day free trial. Trials end
          automatically and never charge a card.
        </p>
      </header>
      {params.result && messages[params.result] && (
        <p role="status" className="mt-5 rounded-lg border border-line bg-surface p-4 text-sm">
          {messages[params.result]}
        </p>
      )}
      <form method="get" className="mt-6 flex flex-wrap gap-2">
        <label htmlFor="support-search" className="sr-only">
          Search by email, username, or account ID
        </label>
        <input
          id="support-search"
          name="q"
          defaultValue={query}
          maxLength={100}
          placeholder="Email, username, or account ID"
          className="min-h-11 min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 text-base sm:text-sm"
        />
        <button
          className="min-h-11 rounded-lg bg-accent px-4 text-sm font-medium text-accent-contrast"
          type="submit"
        >
          Search
        </button>
      </form>
      <p className="mt-4 text-xs text-muted-foreground">
        Subscription status reflects the latest Stripe update. Open Stripe for payment history and
        subscription changes.
      </p>
      <div className="mt-4 space-y-3">
        {visible.length === 0 ? (
          <p className="rounded-xl border border-line bg-surface p-5 text-sm text-muted-foreground">
            No accounts found.
          </p>
        ) : (
          visible.map((row) => (
            <article key={row.id} className="rounded-xl border border-line bg-surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="break-all font-medium">
                    {row.email ?? "No verified recovery email"}
                  </h2>
                  <p className="mt-1 break-all text-xs text-muted-foreground">
                    {row.username ? `@${row.username} · ` : ""}
                    {row.id}
                  </p>
                  <p className="mt-3 text-sm">
                    Subscription:{" "}
                    <span className="text-muted-foreground">
                      {row.subscriptionStatus ?? "None"}
                    </span>
                  </p>
                  <p className="mt-1 text-sm">
                    Free trial:{" "}
                    <span className="text-muted-foreground">
                      {row.trialExpiresAt
                        ? `Active until ${date(row.trialExpiresAt)} (UTC)`
                        : "Not active"}
                    </span>
                  </p>
                  {row.lastGrantedAt && (
                    <p className="mt-2 text-xs leading-5 text-muted-foreground">
                      Last granted {date(row.lastGrantedAt)} UTC by{" "}
                      {row.lastGrantedBy ?? "a deleted administrator"}
                      {row.lastRevokedAt
                        ? `; revoked ${date(row.lastRevokedAt)} UTC by ${row.lastRevokedBy ?? "a deleted administrator"}`
                        : ""}
                      .
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {row.stripeCustomerId && (
                    <form action={refreshSubscriber}>
                      <input type="hidden" name="userId" value={row.id} />
                      <button
                        className="min-h-11 rounded-lg border border-line px-4 text-sm font-medium"
                        type="submit"
                      >
                        Refresh status
                      </button>
                    </form>
                  )}
                  {row.stripeCustomerId && (
                    <a
                      className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 text-sm font-medium"
                      href={`${stripePrefix}${encodeURIComponent(row.stripeCustomerId)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Open in Stripe <span className="sr-only">(opens in a new tab)</span>
                    </a>
                  )}
                  {row.trialExpiresAt ? (
                    <form action={revokeTrial}>
                      <input type="hidden" name="userId" value={row.id} />
                      <button
                        type="submit"
                        className="min-h-11 rounded-lg border border-line px-4 text-sm font-medium"
                      >
                        Revoke trial
                      </button>
                    </form>
                  ) : (
                    <form action={grantTrial}>
                      <input type="hidden" name="userId" value={row.id} />
                      <button
                        type="submit"
                        className="min-h-11 rounded-lg bg-accent px-4 text-sm font-medium text-accent-contrast"
                      >
                        Grant 14-day trial
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </article>
          ))
        )}
      </div>
      <nav aria-label="Account pages" className="mt-6 flex gap-4 text-sm">
        {page > 0 && (
          <a className="underline" href={pageUrl(page - 1)}>
            Previous
          </a>
        )}
        {rows.length > 50 && (
          <a className="underline" href={pageUrl(page + 1)}>
            Next
          </a>
        )}
      </nav>
    </main>
  );
}
