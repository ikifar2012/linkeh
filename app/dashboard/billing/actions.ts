"use server";

import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { accountDeletions, billingAccounts } from "@/db/schema";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/server/auth";
import { stripeClient, syncCustomer, hasPaidAccess, getBillingAccount } from "@/lib/server/billing";

const db = drizzle(env.DB);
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
  const [deleting] = await db
    .select({ userId: accountDeletions.userId })
    .from(accountDeletions)
    .where(eq(accountDeletions.userId, user.id))
    .limit(1);
  if (deleting) redirect("/dashboard/billing?error=deletion");
  const stripe = stripeClient();
  const price = await stripe.prices.retrieve(priceId);
  if (
    !price.active ||
    price.currency !== "cad" ||
    price.unit_amount !== (interval === "year" ? 3000 : 350) ||
    price.recurring?.interval !== interval ||
    price.recurring.interval_count !== 1
  )
    redirect("/dashboard/billing?error=configuration");
  let row = await getBillingAccount(user.id);
  if (!row) {
    const customer = await stripe.customers.create(
      { email: user.email, metadata: { userId: user.id } },
      { idempotencyKey: `linkeh-customer-${user.id}` },
    );
    await db
      .insert(billingAccounts)
      .values({
        userId: user.id,
        stripeCustomerId: customer.id,
        status: "inactive",
        updatedAt: Date.now(),
      })
      .onConflictDoNothing({ target: billingAccounts.userId });
    row = await getBillingAccount(user.id);
  }
  if (!row) throw new Error("Could not create billing account");
  await syncCustomer(row.stripeCustomerId);
  if (await hasPaidAccess(user.id)) redirect("/dashboard/billing");
  const open = await stripe.checkout.sessions.list({
    customer: row.stripeCustomerId,
    status: "open",
    limit: 100,
  });
  if (open.data.some((item) => item.mode === "subscription"))
    redirect("/dashboard/billing?error=open_checkout");
  const checkoutSession = await stripe.checkout.sessions.create(
    {
      mode: "subscription",
      customer: row.stripeCustomerId,
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${config.APP_URL}/dashboard/billing?success=1`,
      cancel_url: `${config.APP_URL}/dashboard/billing?canceled=1`,
    },
    {
      idempotencyKey: `linkeh-checkout-${user.id}-${interval}-${Math.floor(Date.now() / 1800000)}`,
    },
  );
  if (!checkoutSession.url) throw new Error("Stripe did not return a checkout URL");
  redirect(checkoutSession.url);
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
