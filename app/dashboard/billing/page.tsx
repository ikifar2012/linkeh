import { redirect } from "next/navigation";
import Link from "next/link";
import { loadBillingState } from "./actions";
import BillingControls from "./billing-controls";

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string; canceled?: string }>;
}) {
  const billing = await loadBillingState();
  if (!billing) redirect("/login?next=/dashboard/billing");
  const { success, canceled } = await searchParams;
  return (
    <main className="mx-auto max-w-4xl p-6 sm:p-10">
      <p className="text-sm text-muted">CREATOR STUDIO / BILLING</p>
      <h1 className="mt-2 text-3xl font-medium tracking-[-.06em]">Your plan.</h1>
      {success === "1" && (
        <p role="status" className="mt-5 rounded-xl bg-surface-raised p-4 text-sm text-ink">
          Thanks for checking out. Your plan updates after Stripe confirms the subscription; refresh
          this page if it hasn’t appeared yet.
        </p>
      )}
      {canceled === "1" && success !== "1" && (
        <p role="status" className="mt-5 rounded-xl bg-surface-raised p-4 text-sm text-muted">
          Checkout was closed. You can return to it whenever you’re ready.
        </p>
      )}
      <section className="mt-7 rounded-3xl border border-line bg-surface p-6">
        <p className="text-sm text-muted">CURRENT PLAN</p>
        <h2 className="mt-2 text-xl font-medium">
          {billing.plan === "pro" ? "Linkeh Pro" : "Free"}
        </h2>
        <p className="mt-2 text-sm text-muted">
          {billing.plan === "pro"
            ? `${billing.status === "trialing" ? "Your Pro trial is active." : "Your Pro access is active."}${billing.currentPeriodEnd ? ` Current period ends ${new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }).format(billing.currentPeriodEnd)}.` : ""}`
            : "Your creator page and blocks are ready to use."}
        </p>
        {billing.configured &&
        billing.hasProfile &&
        (billing.plan === "free" || billing.canManage) ? (
          <BillingControls plan={billing.plan} canManage={billing.canManage} />
        ) : (
          <div className="mt-5 text-sm text-muted">
            {billing.plan === "pro"
              ? "Billing management isn’t available here yet."
              : billing.configured
                ? "Create your page before choosing a paid plan."
                : "Paid plans aren’t available yet."}
            {billing.configured && !billing.hasProfile && (
              <Link
                href="/dashboard/profile"
                className="ml-1 font-medium text-ink underline underline-offset-4"
              >
                Create your page →
              </Link>
            )}
          </div>
        )}
      </section>
      <section
        aria-labelledby="plan-features"
        className="mt-5 rounded-3xl border border-line bg-surface p-6"
      >
        <h2 id="plan-features" className="font-medium">
          Make your space yours
        </h2>
        <div className="mt-5 grid gap-6 sm:grid-cols-2">
          <div>
            <h3 className="text-sm font-medium">Free</h3>
            <p className="mt-2 text-sm leading-6 text-muted">
              Your Linkeh address, unlimited links, content blocks, and a choice of basic looks.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-medium">Linkeh Pro</h3>
            <p className="mt-2 text-sm leading-6 text-muted">
              Connect a domain you own, personalize your page further, and see page views, link
              clicks, and referral sources. Custom-domain setup is assisted.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
