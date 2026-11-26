import Sparkles from "lucide-react/icons/sparkles";
import Globe from "lucide-react/icons/globe";
import Link2 from "lucide-react/icons/link-2";
import ChartLine from "lucide-react/icons/chart-line";
import ArrowUpRight from "lucide-react/icons/arrow-up-right";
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
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:py-12">
      <p className="text-sm text-muted-foreground">Creator studio / Billing</p>
      <div className="relative mt-6 overflow-hidden rounded-3xl border border-white/10 bg-[#10121b] px-6 py-9 sm:px-10 sm:py-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_85%_0%,rgba(143,128,255,0.26),transparent_42%),radial-gradient(ellipse_at_10%_100%,rgba(70,173,187,0.13),transparent_42%)]"
        />
        <div className="relative max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#b7adff]/25 bg-[#b7adff]/10 px-3 py-1.5 text-xs font-medium text-[#d7d1ff]">
            <Sparkles size={14} aria-hidden="true" /> A little more room to grow
          </span>
          <h1 className="mt-6 text-4xl font-semibold tracking-[-.05em] text-white sm:text-5xl">
            {paid ? "Your subscription is active." : "Make your corner of the internet yours."}
          </h1>
          <p className="mt-4 max-w-lg text-sm leading-6 text-[#c4c4d3] sm:text-base">
            One subscription brings your domain, short links, and insights together across all your
            pages.
          </p>
        </div>
      </div>
      <div className="mt-8 grid gap-9 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-12">
        <section aria-labelledby="included-heading" className="lg:py-3">
          <h2 id="included-heading" className="text-xl font-semibold tracking-tight">
            Everything included
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            More ways to share your work and understand your audience.
          </p>
          <ul className="mt-7 space-y-6">
            <li className="flex gap-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-[#b7adff]/20 bg-[#b7adff]/10 text-[#c7bfff]">
                <Globe size={19} aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-medium">Custom domains</h3>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  Connect a domain you own to your page.
                </p>
              </div>
            </li>
            <li className="flex gap-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-[#b7adff]/20 bg-[#b7adff]/10 text-[#c7bfff]">
                <Link2 size={19} aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-medium">Short links</h3>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  Create and manage shareable links on your domain.
                </p>
              </div>
            </li>
            <li className="flex gap-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-[#b7adff]/20 bg-[#b7adff]/10 text-[#c7bfff]">
                <ChartLine size={19} aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-medium">Analytics</h3>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  See views, clicks, and where your visitors come from.
                </p>
              </div>
            </li>
          </ul>
        </section>
        <section aria-label="Subscription options" className="min-w-0">
          {params.success && !paid && (
            <p className="mb-4 rounded-xl border border-line bg-surface p-4 text-sm" role="status">
              Payment submitted. Access will update when Stripe confirms your subscription; refresh
              this page shortly.
            </p>
          )}
          {params.canceled && (
            <p className="mb-4 rounded-xl border border-line bg-surface p-4 text-sm" role="status">
              Checkout canceled.
            </p>
          )}
          {params.error && (
            <p className="mb-4 rounded-xl border border-line bg-surface p-4 text-sm" role="alert">
              {params.error === "open_checkout"
                ? "You already have a checkout in progress. Complete it or wait for it to expire before starting another."
                : "Billing is unavailable right now. Please try again later."}
            </p>
          )}
          {!paid && (
            <div className="grid gap-3 sm:grid-cols-2">
              <form
                action={checkout}
                className="flex flex-col rounded-2xl border border-line bg-surface p-5 sm:p-6"
              >
                <h3 className="font-semibold">Monthly</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  A little more freedom, month to month.
                </p>
                <p className="mt-8">
                  <strong className="text-3xl font-semibold tracking-tight">CA$3.50</strong>
                  <span className="text-sm text-muted-foreground"> / month</span>
                </p>
                <button
                  name="interval"
                  value="month"
                  className="mt-6 min-h-11 w-full rounded-xl border border-line bg-surface-raised px-4 py-2 text-sm font-medium hover:bg-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                  type="submit"
                >
                  Choose monthly
                </button>
              </form>
              <form
                action={checkout}
                className="relative flex flex-col overflow-hidden rounded-2xl border border-[#b7adff]/40 bg-[#181526] p-5 sm:p-6"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(160,139,255,0.2),transparent_65%)]"
                />
                <div className="relative flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold text-white">Yearly</h3>
                  <span className="rounded-full bg-[#d3caff] px-2.5 py-1 text-xs font-semibold text-[#241c42]">
                    Save 28.6%
                  </span>
                </div>
                <p className="relative mt-2 text-sm leading-6 text-[#c8c2d8]">
                  Your whole year, for less.
                </p>
                <p className="relative mt-8">
                  <strong className="text-3xl font-semibold tracking-tight text-white">
                    CA$30
                  </strong>
                  <span className="text-sm text-[#c8c2d8]"> / year</span>
                </p>
                <button
                  name="interval"
                  value="year"
                  className="relative mt-6 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#d3caff] px-4 py-2 text-sm font-semibold text-[#241c42] hover:bg-[#e2dcff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  type="submit"
                >
                  Choose yearly <ArrowUpRight size={15} aria-hidden="true" />
                </button>
              </form>
            </div>
          )}
          {!paid && (
            <p className="mt-4 text-xs leading-5 text-muted-foreground">
              Yearly savings compared with 12 monthly payments. Rounded to one decimal place.
              Pricing is in Canadian dollars.
            </p>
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
