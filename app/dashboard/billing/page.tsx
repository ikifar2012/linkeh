import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { env } from "cloudflare:workers";
import { auth } from "@/lib/server/auth";
import { hasPaidAccess } from "@/lib/server/billing";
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
    env.DB.prepare("SELECT stripe_customer_id FROM billing_accounts WHERE user_id = ?")
      .bind(session.user.id)
      .first(),
  ]);
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6">
      <p className="text-sm text-muted-foreground">Creator studio</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-[-.04em]">Billing</h1>
      <div className="mt-8 rounded-xl border border-line bg-surface p-6">
        <h2 className="text-xl font-semibold">
          {paid ? "Your subscription is active" : "Unlock more with a subscription"}
        </h2>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Get short links, custom domains, and analytics for all your pages. Pricing and billing
          details are shown in Stripe Checkout.
        </p>
        {params.success && !paid && (
          <p className="mt-4 text-sm">
            Payment submitted. Access will update when Stripe confirms your subscription; refresh
            this page shortly.
          </p>
        )}
        {params.canceled && <p className="mt-4 text-sm">Checkout canceled.</p>}
        {params.error && (
          <p className="mt-4 text-sm">
            {params.error === "open_checkout"
              ? "You already have a checkout in progress. Complete it or wait for it to expire before starting another."
              : "Billing is unavailable right now. Please try again later."}
          </p>
        )}
        <div className="mt-6 flex flex-wrap gap-3">
          {!paid && (
            <form action={checkout}>
              <button
                name="interval"
                value="month"
                className="rounded-lg bg-ink px-4 py-2 text-sm font-medium text-canvas"
                type="submit"
              >
                CA$3.50 / month
              </button>
              <button
                name="interval"
                value="year"
                className="ml-3 rounded-lg border border-line px-4 py-2 text-sm font-medium"
                type="submit"
              >
                CA$37.58 / year
              </button>
            </form>
          )}
          {customer && (
            <form action={portal}>
              <button
                className="rounded-lg border border-line px-4 py-2 text-sm font-medium"
                type="submit"
              >
                Manage billing
              </button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
