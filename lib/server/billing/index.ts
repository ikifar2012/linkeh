import { env } from "cloudflare:workers";
import Stripe from "stripe";

const config = env as unknown as CloudflareEnv;
export function stripeClient() {
  if (!config.STRIPE_SECRET_KEY) throw new Error("Stripe is not configured");
  return new Stripe(config.STRIPE_SECRET_KEY, { httpClient: Stripe.createFetchHttpClient() });
}
export async function hasPaidAccess(userId: string) {
  const row = await env.DB.prepare("SELECT status FROM billing_accounts WHERE user_id = ?")
    .bind(userId)
    .first<{ status: string }>();
  return row?.status === "active" || row?.status === "trialing";
}
export async function requirePaidAccess(userId: string) {
  if (!(await hasPaidAccess(userId))) {
    const { redirect } = await import("next/navigation");
    redirect("/dashboard/billing?upgrade=1");
  }
}
/** Reconcile from Stripe's current state so delayed or repeated webhooks cannot restore stale access. */
export async function syncCustomer(customerId: string) {
  if (!config.STRIPE_MONTHLY_PRICE_ID || !config.STRIPE_YEARLY_PRICE_ID)
    throw new Error("Stripe price is not configured");
  const startedAt = Date.now();
  const stripe = stripeClient();
  const subscriptions = await stripe.subscriptions.list({
    customer: customerId,
    status: "all",
    limit: 100,
  });
  if (subscriptions.has_more) throw new Error("Too many subscriptions to reconcile safely");
  const eligible = subscriptions.data.find(
    (subscription) =>
      (subscription.status === "active" || subscription.status === "trialing") &&
      subscription.items.data.some((item) =>
        [config.STRIPE_MONTHLY_PRICE_ID, config.STRIPE_YEARLY_PRICE_ID].includes(item.price.id),
      ),
  );
  await env.DB.prepare(
    "UPDATE billing_accounts SET status = ?, updated_at = ? WHERE stripe_customer_id = ? AND updated_at <= ?",
  )
    .bind(eligible?.status ?? "inactive", startedAt, customerId, startedAt)
    .run();
}
