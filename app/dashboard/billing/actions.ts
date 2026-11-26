"use server";

import { env } from "cloudflare:workers";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/server/auth";
import { getBillingAccount, stripeClient } from "@/lib/server/billing";
import {
  createOrResumeCheckout,
  pendingOrder,
  reconcileOrder,
  reserveOrder,
  verifiedBillingEmail,
} from "@/lib/server/billing/checkout";

const config = env as unknown as CloudflareEnv;
async function account() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login?next=/dashboard/billing");
  return session.user;
}
export async function checkout(form: FormData) {
  const user = await account();
  const interval = form.get("interval") === "year" ? "year" : "month";
  const priceId =
    interval === "year" ? config.STRIPE_YEARLY_PRICE_ID : config.STRIPE_MONTHLY_PRICE_ID;
  if (!priceId || !config.APP_URL) redirect("/dashboard/billing?error=configuration");
  const email = await verifiedBillingEmail(user.id);
  if (!email) redirect("/recovery/setup?next=%2Fdashboard%2Fbilling");
  let destination: string | null = null;
  try {
    const stripe = stripeClient();
    const price = await stripe.prices.retrieve(priceId);
    if (
      !price.active ||
      price.currency !== "cad" ||
      price.unit_amount !== (interval === "year" ? 3000 : 350) ||
      price.recurring?.interval !== interval ||
      price.recurring.interval_count !== 1
    )
      throw new Error("Stripe price configuration does not match displayed pricing");
    let order = await pendingOrder(user.id);
    if (order) {
      order = await reconcileOrder(order);
      if (order.state === "complete" || order.state === "expired") order = undefined;
    }
    // Avoid reserving a checkout for a customer who already has a subscription.
    // The reservation still guards the actual creation against concurrent requests.
    if (!order) {
      const billing = await getBillingAccount(user.id);
      if (billing) {
        for await (const subscription of stripe.subscriptions.list({
          customer: billing.stripeCustomerId,
          status: "all",
          limit: 100,
        })) {
          if (!["canceled", "incomplete_expired"].includes(subscription.status)) {
            destination = "/dashboard/billing?existing=1";
            break;
          }
        }
      }
    }
    if (!order && !destination) order = await reserveOrder(user.id, email, priceId, interval);
    if (destination) {
      /* Existing subscription can be managed in the portal. */
    } else if (!order) destination = "/dashboard/billing?error=deletion";
    else if (order.interval !== interval) destination = "/dashboard/billing?error=open_checkout";
    else {
      const result = await createOrResumeCheckout(order, config.APP_URL);
      destination =
        result.kind === "checkout"
          ? result.url
          : result.kind === "subscription"
            ? "/dashboard/billing?existing=1"
            : "/dashboard/billing?error=retry";
    }
  } catch (error) {
    console.error("Unable to start Stripe checkout", error);
    destination = "/dashboard/billing?error=checkout";
  }
  redirect(destination);
}
export async function portal() {
  const user = await account();
  const row = await getBillingAccount(user.id);
  if (!row || !config.APP_URL) redirect("/dashboard/billing");
  const session = await stripeClient().billingPortal.sessions.create({
    customer: row.stripeCustomerId,
    return_url: `${config.APP_URL}/dashboard/billing`,
  });
  redirect(session.url);
}

export async function cancelCheckout() {
  const user = await account();
  const order = await pendingOrder(user.id);
  if (!order?.stripeSessionId) redirect("/dashboard/billing?error=checkout");
  let canceled = false;
  try {
    const stripe = stripeClient();
    const session = await stripe.checkout.sessions.retrieve(order.stripeSessionId);
    if (session.status === "open")
      await stripe.checkout.sessions.expire(
        session.id,
        {},
        { idempotencyKey: `linkeh-expire-${order.id}` },
      );
    const updated = await reconcileOrder(order);
    canceled = updated.state === "expired";
  } catch (error) {
    console.error("Unable to close checkout", error);
  }
  redirect(canceled ? "/dashboard/billing?canceled=1" : "/dashboard/billing?error=checkout");
}
