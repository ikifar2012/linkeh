import Globe from "lucide-react/icons/globe";
import Link2 from "lucide-react/icons/link-2";
import ChartLine from "lucide-react/icons/chart-line";
import ShieldCheck from "lucide-react/icons/shield-check";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/server/auth";
import { getAccess } from "@/lib/server/billing/paid-access";
import { getBillingAccount } from "@/lib/server/billing/billing-accounts";
import { pendingOrder } from "@/lib/server/billing/checkout";
import { cancelCheckout, checkout, portal } from "./actions";

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{
    upgrade?: string;
    success?: string;
    canceled?: string;
    existing?: string;
    error?: string;
  }>;
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login?next=/dashboard/billing");
  const [access, params, customer, order] = await Promise.all([
    getAccess(session.user.id),
    searchParams,
    getBillingAccount(session.user.id),
    pendingOrder(session.user.id),
  ]);
  const paid = access.allowed;
  const canSubscribe = !access.admin && !access.subscribed;
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <header className="border-b border-line pb-6">
        <p className="text-sm text-muted-foreground">Creator studio</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-[-.04em]">Billing</h1>
        <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
          {access.admin && customer
            ? "Your administrator access is complimentary. Any existing Stripe subscription is separate and can be managed below."
            : access.admin
              ? "Your administrator account has complimentary access to all paid features."
              : access.subscribed
                ? "Your subscription is active across all your pages."
                : access.trialExpiresAt
                  ? `Your free trial ends ${new Intl.DateTimeFormat("en-CA", { dateStyle: "long", timeStyle: "short", timeZone: "UTC" }).format(new Date(access.trialExpiresAt))} (UTC). No payment will be taken automatically.`
                  : "One subscription for custom domains, short links, and analytics across all your pages."}
        </p>
      </header>
      <div className="mt-8 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-14">
        <section aria-labelledby="included-heading">
          <h2 id="included-heading" className="text-lg font-semibold">
            {access.admin
              ? "Included with administrator access"
              : "Included with your subscription"}
          </h2>
          <ul className="mt-2 divide-y divide-line">
            <li className="flex gap-3 py-4">
              <Globe
                size={18}
                className="mt-0.5 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <div>
                <h3 className="text-sm font-medium">Custom domains</h3>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  Connect a domain you own to your page.
                </p>
              </div>
            </li>
            <li className="flex gap-3 py-4">
              <Link2
                size={18}
                className="mt-0.5 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <div>
                <h3 className="text-sm font-medium">Short links</h3>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  Create and manage shareable links on your domain.
                </p>
              </div>
            </li>
            <li className="flex gap-3 py-4">
              <ChartLine
                size={18}
                className="mt-0.5 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <div>
                <h3 className="text-sm font-medium">Analytics</h3>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  See views, clicks, and where visitors come from.
                </p>
              </div>
            </li>
          </ul>
        </section>
        <section aria-label="Subscription options" className="min-w-0">
          {paid && (
            <div className="rounded-xl border border-line bg-surface p-5 sm:p-6">
              <div className="flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-raised text-ink">
                  <ShieldCheck size={19} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm text-muted-foreground">Your access</p>
                  <h2 className="mt-1 text-lg font-semibold">
                    {access.admin
                      ? "Administrator access"
                      : access.subscribed
                        ? "Subscription active"
                        : "Free trial active"}
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    {access.admin
                      ? "All paid features are available to your administrator account at no charge."
                      : access.subscribed
                        ? "Your subscription unlocks all paid features across your pages."
                        : `Your trial ends ${new Intl.DateTimeFormat("en-CA", { dateStyle: "long", timeStyle: "short", timeZone: "UTC" }).format(new Date(access.trialExpiresAt!))} UTC. No payment will be taken automatically.`}
                  </p>
                </div>
              </div>
            </div>
          )}
          {params.success && !paid && (
            <p className="mb-4 rounded-lg border border-line bg-surface p-4 text-sm" role="status">
              Payment submitted. Access will update when Stripe confirms your subscription; refresh
              this page shortly.
            </p>
          )}
          {params.existing && (
            <p className="mb-4 rounded-lg border border-line bg-surface p-4 text-sm" role="status">
              You already have a subscription. Use Manage billing to view or update it.
            </p>
          )}
          {params.canceled && (
            <p className="mb-4 rounded-lg border border-line bg-surface p-4 text-sm" role="status">
              Checkout canceled.
            </p>
          )}
          {params.error && (
            <p className="mb-4 rounded-lg border border-line bg-surface p-4 text-sm" role="alert">
              {params.error === "open_checkout"
                ? "You already have a checkout in progress. Complete it or wait for it to expire before starting another."
                : params.error === "rate_limit"
                  ? "Too many billing requests. Please wait and try again later."
                  : "Billing is unavailable right now. Please try again later."}
            </p>
          )}
          {order && (
            <div className="mb-4 rounded-lg border border-line bg-surface p-4 text-sm">
              <p>
                You have a {order.interval === "year" ? "yearly" : "monthly"} checkout in progress.
              </p>
              {paid && !order.stripeSessionId && (
                <p className="mt-2 text-muted-foreground">
                  Your access is active, but this checkout is still being reconciled. Contact
                  support if it does not clear.
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-3">
                {canSubscribe && (
                  <form action={checkout}>
                    <button
                      type="submit"
                      name="interval"
                      value={order.interval}
                      className="min-h-11 rounded-lg bg-accent px-4 text-sm font-medium text-accent-contrast"
                    >
                      Resume checkout
                    </button>
                  </form>
                )}
                {order.stripeSessionId && (
                  <form action={cancelCheckout}>
                    <button
                      type="submit"
                      className="min-h-11 rounded-lg border border-line px-4 text-sm font-medium"
                    >
                      Close checkout
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}
          {canSubscribe && (
            <>
              <h2 className="text-lg font-semibold">Choose how to pay</h2>
              <div className="mt-4 grid gap-3 grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))]">
                <form
                  action={checkout}
                  className="flex flex-col rounded-xl border border-line bg-surface p-5"
                >
                  <h3 className="text-sm font-medium">Monthly</h3>
                  <p className="mt-4">
                    <strong className="text-3xl font-semibold tracking-tight">CA$3.50</strong>
                    <span className="text-sm text-muted-foreground"> / month</span>
                  </p>
                  <p className="mt-2 flex-1 text-sm text-muted-foreground">Billed monthly</p>
                  <button
                    name="interval"
                    value="month"
                    className="mt-6 min-h-11 w-full rounded-lg border border-line bg-surface-raised px-4 py-2 text-sm font-medium hover:bg-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                    type="submit"
                  >
                    Choose monthly
                  </button>
                </form>
                <form
                  action={checkout}
                  className="flex flex-col rounded-xl border border-line bg-surface p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-medium">Yearly</h3>
                    <span className="text-xs font-medium text-success">Save 28.6%</span>
                  </div>
                  <p className="mt-4">
                    <strong className="text-3xl font-semibold tracking-tight">CA$30</strong>
                    <span className="text-sm text-muted-foreground"> / year</span>
                  </p>
                  <p className="mt-2 flex-1 text-sm text-muted-foreground">Billed yearly</p>
                  <button
                    name="interval"
                    value="year"
                    className="mt-6 min-h-11 w-full rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-contrast hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                    type="submit"
                  >
                    Choose yearly
                  </button>
                </form>
              </div>
              <p className="mt-3 text-xs leading-5 text-muted-foreground">
                Savings compared with 12 monthly payments, rounded to one decimal place. Prices are
                in Canadian dollars.
              </p>
            </>
          )}
          {customer && (
            <form action={portal}>
              <button
                className="mt-5 min-h-11 rounded-lg border border-line px-4 py-2 text-sm font-medium hover:bg-surface-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                type="submit"
              >
                Manage billing
              </button>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}
