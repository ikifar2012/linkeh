import { env } from "cloudflare:workers";
import Stripe from "stripe";
import { and, eq, lte } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { billingAccounts } from "@/db/schema";

const db = drizzle(env.DB);
const config = env as unknown as CloudflareEnv;
export function stripeClient() {
  if (!config.STRIPE_SECRET_KEY) throw new Error("Stripe is not configured");
  return new Stripe(config.STRIPE_SECRET_KEY, { httpClient: Stripe.createFetchHttpClient() });
}
export async function getBillingAccount(userId: string) {
  const [account] = await db
    .select()
    .from(billingAccounts)
    .where(eq(billingAccounts.userId, userId))
    .limit(1);
  return account;
}
export async function hasPaidAccess(userId: string) {
  const account = await getBillingAccount(userId);
  return account?.status === "active" || account?.status === "trialing";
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
  let eligible: "active" | "trialing" | null = null;
  for await (const subscription of stripe.subscriptions.list({
    customer: customerId,
    status: "all",
    limit: 100,
  })) {
    if (
      (subscription.status === "active" || subscription.status === "trialing") &&
      subscription.items.data.some((item) =>
        [config.STRIPE_MONTHLY_PRICE_ID, config.STRIPE_YEARLY_PRICE_ID].includes(item.price.id),
      )
    ) {
      eligible = subscription.status === "active" ? "active" : "trialing";
      break;
    }
  }
  await db
    .update(billingAccounts)
    .set({ status: eligible ?? "inactive", updatedAt: startedAt })
    .where(
      and(
        eq(billingAccounts.stripeCustomerId, customerId),
        lte(billingAccounts.updatedAt, startedAt),
      ),
    );
}
