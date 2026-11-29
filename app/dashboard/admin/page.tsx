import { env } from "cloudflare:workers";
import Search from "lucide-react/icons/search";
import Users from "lucide-react/icons/users";
import CreditCard from "lucide-react/icons/credit-card";
import Clock from "lucide-react/icons/clock";
import ExternalLink from "lucide-react/icons/external-link";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { DashboardNumber } from "@/components/dashboard-number";
import { creatorAddress } from "@/lib/profile/address";
import {
  listSubscribers,
  subscriberCounts,
  type SubscriberFilter,
} from "@/lib/server/admin/subscribers";
import { requireAdmin } from "@/lib/server/admin";
import { isAdmin } from "@/lib/server/admin/access";
import { grantTrial, refreshSubscriber, revokeTrial } from "./actions";

export const dynamic = "force-dynamic";

const date = (time: number) =>
  new Intl.DateTimeFormat("en-CA", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(time));
const messages: Record<string, string> = {
  granted: "Free access granted or extended. No payment method is required.",
  revoked: "Free trial revoked. Any paid subscription remains active.",
  unchanged: "No change was made. The account may be unavailable or the trial has already ended.",
  invalid: "Account not found.",
  invalid_duration: "Enter a trial length between 1 and 365 days.",
  refreshed: "Subscription status refreshed from Stripe.",
  refresh_failed: "Could not refresh the subscription. Check Stripe configuration and try again.",
};
const filters = [
  ["all", "All accounts"],
  ["subscribed", "Subscribed"],
  ["trial", "Free trial"],
  ["free", "Free plan"],
] as const;

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; result?: string; page?: string; filter?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const filter: SubscriberFilter = filters.some(([value]) => value === params.filter)
    ? (params.filter as SubscriberFilter)
    : "all";
  const parsedPage = Number.parseInt(params.page ?? "0", 10);
  const page = Number.isFinite(parsedPage) ? Math.max(0, Math.min(10000, parsedPage)) : 0;
  const [rows, counts] = await Promise.all([
    listSubscribers(query, page, filter),
    subscriberCounts(),
  ]);
  const visible = rows.slice(0, 50);
  const stripePrefix = (env as unknown as CloudflareEnv).STRIPE_SECRET_KEY?.match(
    /^(?:sk|rk)_test_/,
  )
    ? "https://dashboard.stripe.com/test/customers/"
    : "https://dashboard.stripe.com/customers/";
  const url = (nextFilter: SubscriberFilter, nextPage = 0) => {
    const next = new URLSearchParams();
    if (query) next.set("q", query);
    if (nextFilter !== "all") next.set("filter", nextFilter);
    if (nextPage) next.set("page", String(nextPage));
    const suffix = next.toString();
    return `/dashboard/admin${suffix ? `?${suffix}` : ""}`;
  };
  const context = { q: query, filter, page: String(page) };
  const contextFields = Object.entries(context).map(([name, value]) => (
    <input key={name} type="hidden" name={name} value={value} />
  ));
  const button =
    "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-line px-3 text-sm font-medium text-ink hover:bg-surface-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

  return (
    <main className="mx-auto w-full max-w-7xl px-4 pb-12 pt-8 sm:px-6 lg:px-8 lg:pt-10">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-7">
        <div>
          <p className="text-sm text-muted-foreground">Administration</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-[-.04em] sm:text-4xl">
            Subscribers &amp; support
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
            Find accounts, manage free access, and help your subscribers.
          </p>
        </div>
      </header>
      {params.result && messages[params.result] && (
        <p role="status" className="mt-5 rounded-xl border border-line bg-surface p-4 text-sm">
          {messages[params.result]}
        </p>
      )}
      <section aria-label="Account overview" className="mt-7 grid gap-3 sm:grid-cols-3">
        {[
          {
            label: "Accounts",
            value: counts.accounts,
            detail: "All registered accounts",
            Icon: Users,
          },
          {
            label: "Subscribed",
            value: counts.subscribed,
            detail: "Active Stripe subscriptions",
            Icon: CreditCard,
          },
          {
            label: "Free trials",
            value: counts.trial,
            detail: "Accounts with an active trial",
            Icon: Clock,
          },
        ].map(({ label, value, detail, Icon }) => (
          <div key={label} className="rounded-2xl border border-line bg-surface p-5">
            <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
              <span>{label}</span>
              <Icon size={18} aria-hidden="true" />
            </div>
            <p className="mt-4 text-3xl font-semibold tracking-tight tabular-nums">
              <DashboardNumber value={value} animateOnMount />
            </p>
            <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
          </div>
        ))}
      </section>
      <section className="mt-9" aria-labelledby="accounts-heading">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="accounts-heading" className="text-xl font-semibold tracking-tight">
              Accounts
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Search by recovery email, username, domain, or user ID.
            </p>
          </div>
          <form method="get" className="flex w-full gap-2 sm:w-auto">
            {filter !== "all" && <input type="hidden" name="filter" value={filter} />}
            <label className="relative min-w-0 flex-1 sm:w-72">
              <span className="sr-only">Search accounts</span>
              <Search
                size={16}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <input
                key={query}
                name="q"
                defaultValue={query}
                maxLength={100}
                placeholder="Search accounts"
                className="min-h-11 w-full rounded-lg border border-line bg-surface py-2 pl-9 pr-3 text-base sm:text-sm"
              />
            </label>
            <button
              type="submit"
              className="min-h-11 rounded-lg bg-accent px-4 text-sm font-medium text-accent-contrast hover:bg-accent-hover"
            >
              Search
            </button>
          </form>
        </div>
        <nav
          aria-label="Filter accounts"
          className="mt-5 flex flex-wrap gap-2 border-b border-line pb-4"
        >
          {filters.map(([value, label]) => (
            <Link
              key={value}
              href={url(value)}
              aria-current={filter === value ? "page" : undefined}
              className={`rounded-lg px-3 py-2 text-sm font-medium ${filter === value ? "bg-surface-raised text-ink" : "text-muted-foreground hover:bg-surface hover:text-ink"}`}
            >
              {label}
            </Link>
          ))}
        </nav>
        <p className="mt-4 text-xs leading-5 text-muted-foreground">
          Counts cover all accounts. Free trials may overlap with subscriptions. Subscription status
          reflects the latest Stripe update.
        </p>
        <div className="mt-4 space-y-3">
          {visible.length === 0 ? (
            <div className="rounded-2xl border border-line bg-surface px-5 py-10 text-center">
              <p className="font-medium">No accounts found</p>
              <p className="mt-2 text-sm text-muted-foreground">
                Try another search or choose a different filter.
              </p>
              <Link
                className="mt-4 inline-block text-sm underline underline-offset-4"
                href="/dashboard/admin"
              >
                Clear search and filters
              </Link>
            </div>
          ) : (
            visible.map((row) => {
              const subscribed =
                row.subscriptionStatus === "active" || row.subscriptionStatus === "trialing";
              const admin = isAdmin(row.id);
              const status = admin
                ? "Administrator"
                : subscribed
                  ? "Subscribed"
                  : row.trialExpiresAt
                    ? "Free trial"
                    : "Free plan";
              return (
                <article
                  key={row.id}
                  className="overflow-hidden rounded-2xl border border-line bg-surface"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4 p-5 sm:p-6">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="break-all font-semibold">
                          {row.email ?? "No verified recovery email"}
                        </h3>
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-medium ${admin || subscribed || row.trialExpiresAt ? "bg-success/15 text-success" : "bg-surface-raised text-muted-foreground"}`}
                        >
                          {status}
                        </span>
                      </div>
                      <p className="mt-2 break-all text-sm text-muted-foreground">
                        {row.username ? `@${row.username} · ` : ""}
                        {row.id}
                      </p>
                      <p className="mt-2 text-xs text-muted-foreground">
                        Joined {date(row.createdAt.getTime())} UTC ·{" "}
                        <DashboardNumber value={row.profileCount} />{" "}
                        {row.profileCount === 1 ? "page" : "pages"}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Link
                        className={button}
                        href={`/dashboard/admin/${encodeURIComponent(row.id)}`}
                      >
                        Technical support
                      </Link>
                      {row.email && (
                        <a className={button} href={`mailto:${encodeURIComponent(row.email)}`}>
                          Email
                        </a>
                      )}
                      {row.username && (
                        <a
                          className={button}
                          href={creatorAddress(row.username, env.BASE_DOMAIN, env.APP_URL)}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          View page <ExternalLink size={14} aria-hidden="true" />
                          <span className="sr-only"> (opens in a new tab)</span>
                        </a>
                      )}
                      {row.stripeCustomerId && (
                        <a
                          className={button}
                          href={`${stripePrefix}${encodeURIComponent(row.stripeCustomerId)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Stripe <ExternalLink size={14} aria-hidden="true" />
                          <span className="sr-only"> (opens in a new tab)</span>
                        </a>
                      )}
                    </div>
                  </div>
                  <div className="grid gap-4 border-t border-line px-5 py-4 sm:grid-cols-2 sm:px-6">
                    <div>
                      <p className="text-xs text-muted-foreground">Stripe subscription</p>
                      <p className="mt-1 text-sm">{row.subscriptionStatus ?? "No subscription"}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Free trial</p>
                      <p className="mt-1 text-sm">
                        {row.trialExpiresAt
                          ? `Until ${date(row.trialExpiresAt)} UTC`
                          : "Not active"}
                      </p>
                    </div>
                  </div>
                  <details className="group border-t border-line px-5 sm:px-6">
                    <summary className="cursor-pointer py-4 text-sm font-medium text-ink">
                      Manage access{" "}
                      <span className="text-muted-foreground">· Trial and support actions</span>
                    </summary>
                    <div className="flex flex-wrap items-end gap-3 pb-5">
                      <form action={grantTrial} className="flex flex-wrap items-end gap-2">
                        {contextFields}
                        <input type="hidden" name="userId" value={row.id} />
                        <label className="grid gap-1.5 text-xs text-muted-foreground">
                          Trial length (days)
                          <input
                            className="min-h-10 w-24 rounded-lg border border-line bg-canvas px-3 text-sm text-ink"
                            name="days"
                            type="number"
                            min="1"
                            max="365"
                            step="1"
                            defaultValue="14"
                            required
                          />
                        </label>
                        <button
                          type="submit"
                          className="min-h-10 rounded-lg bg-accent px-4 text-sm font-medium text-accent-contrast hover:bg-accent-hover"
                        >
                          {row.trialExpiresAt ? "Extend trial" : "Grant trial"}
                        </button>
                      </form>
                      {row.trialExpiresAt && (
                        <form action={revokeTrial}>
                          {contextFields}
                          <input type="hidden" name="userId" value={row.id} />
                          <button type="submit" className={buttonVariants("destructive-ghost")}>
                            Revoke trial
                          </button>
                        </form>
                      )}
                      {row.stripeCustomerId && (
                        <form action={refreshSubscriber}>
                          {contextFields}
                          <input type="hidden" name="userId" value={row.id} />
                          <button type="submit" className={button}>
                            Refresh Stripe status
                          </button>
                        </form>
                      )}
                    </div>
                    {row.lastGrantedAt && (
                      <p className="pb-5 text-xs leading-5 text-muted-foreground">
                        Last granted {date(row.lastGrantedAt)} UTC by{" "}
                        {row.lastGrantedBy ?? "a deleted administrator"}
                        {row.lastRevokedAt
                          ? `; revoked ${date(row.lastRevokedAt)} UTC by ${row.lastRevokedBy ?? "a deleted administrator"}`
                          : ""}
                        .
                      </p>
                    )}
                  </details>
                </article>
              );
            })
          )}
        </div>
        <nav aria-label="Account pages" className="mt-6 flex items-center gap-4 text-sm">
          {page > 0 && (
            <Link className="underline underline-offset-4" href={url(filter, page - 1)}>
              Previous
            </Link>
          )}
          <span className="text-muted-foreground">Page {page + 1}</span>
          {rows.length > 50 && (
            <Link className="underline underline-offset-4" href={url(filter, page + 1)}>
              Next
            </Link>
          )}
        </nav>
      </section>
    </main>
  );
}
