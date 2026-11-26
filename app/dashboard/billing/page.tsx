import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/server/auth";
import { getBillingAccount, hasPaidAccess } from "@/lib/server/billing";
import { checkout, portal } from "./actions";

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ upgrade?: string; success?: string; canceled?: string; error?: string }>;
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login?next=/dashboard/billing");
  const [paid, params, customer] = await Promise.all([
    hasPaidAccess(session.user.id),
    searchParams,
    getBillingAccount(session.user.id),
  ]);
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6">
      <p className="text-sm text-muted-foreground">Creator studio</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-[-.04em]">Billing</h1>
      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <section>
          <h2 className="text-xl font-semibold">
            {paid ? "Your subscription is active" : "Everything you need to share and grow"}
          </h2>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            One subscription covers all your pages.
          </p>
          <ul className="mt-6 space-y-5">
            <li>
              <h3 className="font-medium">Custom domains</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Connect a domain you own to your page.
              </p>
            </li>
            <li>
              <h3 className="font-medium">Short links</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Create and manage shareable links on your domain.
              </p>
            </li>
            <li>
              <h3 className="font-medium">Analytics</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                See views, clicks, and where your visitors come from.
              </p>
            </li>
          </ul>
        </section>
        <section
          aria-label="Subscription options"
          className="rounded-xl border border-line bg-surface p-5 sm:p-6"
        >
          {params.success && !paid && (
            <p className="mb-5 text-sm" role="status">
              Payment submitted. Access will update when Stripe confirms your subscription; refresh
              this page shortly.
            </p>
          )}
          {params.canceled && (
            <p className="mb-5 text-sm" role="status">
              Checkout canceled.
            </p>
          )}
          {params.error && (
            <p className="mb-5 text-sm" role="alert">
              {params.error === "open_checkout"
                ? "You already have a checkout in progress. Complete it or wait for it to expire before starting another."
                : "Billing is unavailable right now. Please try again later."}
            </p>
          )}
          {!paid && (
            <div className="space-y-3">
              <form action={checkout} className="rounded-xl border border-line p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-semibold">Monthly</h3>
                  <p>
                    <strong className="text-2xl">CA$3.50</strong>
                    <span className="text-sm text-muted-foreground"> / month</span>
                  </p>
                </div>
                <button
                  name="interval"
                  value="month"
                  className="mt-4 min-h-11 w-full rounded-lg border border-line px-4 py-2 text-sm font-medium"
                  type="submit"
                >
                  Choose monthly
                </button>
              </form>
              <form action={checkout} className="rounded-xl border border-accent p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-semibold">Yearly</h3>
                  <p>
                    <strong className="text-2xl">CA$30</strong>
                    <span className="text-sm text-muted-foreground"> / year</span>
                  </p>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  Save CA$12 per year compared with monthly billing.
                </p>
                <button
                  name="interval"
                  value="year"
                  className="mt-4 min-h-11 w-full rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-contrast"
                  type="submit"
                >
                  Choose yearly
                </button>
              </form>
            </div>
          )}
          {customer && (
            <form action={portal}>
              <button
                className="mt-5 min-h-11 rounded-lg border border-line px-4 py-2 text-sm font-medium"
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
