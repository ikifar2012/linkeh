"use server";

import { env } from "cloudflare:workers";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/server/auth";
import { stripeClient, syncCustomer, hasPaidAccess } from "@/lib/server/billing";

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
  const deleting = await env.DB.prepare("SELECT 1 FROM account_deletions WHERE user_id = ?")
    .bind(user.id)
    .first();
  if (deleting) redirect("/dashboard/billing?error=deletion");
  const stripe = stripeClient();
  const price = await stripe.prices.retrieve(priceId);
  if (
    !price.active ||
    price.currency !== "cad" ||
    price.unit_amount !== (interval === "year" ? 3758 : 350) ||
    price.recurring?.interval !== interval ||
    price.recurring.interval_count !== 1
  )
    redirect("/dashboard/billing?error=configuration");
  let row = await env.DB.prepare(
    "SELECT stripe_customer_id FROM billing_accounts WHERE user_id = ?",
  )
    .bind(user.id)
    .first<{ stripe_customer_id: string }>();
  if (!row) {
    const customer = await stripe.customers.create(
      { email: user.email, metadata: { userId: user.id } },
      { idempotencyKey: `linkeh-customer-${user.id}` },
    );
    await env.DB.prepare(
      "INSERT INTO billing_accounts (user_id, stripe_customer_id, status, updated_at) VALUES (?, ?, 'inactive', ?) ON CONFLICT(user_id) DO NOTHING",
    )
      .bind(user.id, customer.id, Date.now())
      .run();
    row = await env.DB.prepare("SELECT stripe_customer_id FROM billing_accounts WHERE user_id = ?")
      .bind(user.id)
      .first<{ stripe_customer_id: string }>();
  }
  if (!row) throw new Error("Could not create billing account");
  await syncCustomer(row.stripe_customer_id);
  if (await hasPaidAccess(user.id)) redirect("/dashboard/billing");
  const open = await stripe.checkout.sessions.list({
    customer: row.stripe_customer_id,
    status: "open",
    limit: 100,
  });
  if (open.data.some((item) => item.mode === "subscription"))
    redirect("/dashboard/billing?error=open_checkout");
  const checkoutSession = await stripe.checkout.sessions.create(
    {
      mode: "subscription",
      customer: row.stripe_customer_id,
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
  const row = await env.DB.prepare(
    "SELECT stripe_customer_id FROM billing_accounts WHERE user_id = ?",
  )
    .bind(user.id)
    .first<{ stripe_customer_id: string }>();
  if (!row || !config.APP_URL) redirect("/dashboard/billing");
  const session = await stripeClient().billingPortal.sessions.create({
    customer: row.stripe_customer_id,
    return_url: `${config.APP_URL}/dashboard/billing`,
  });
  redirect(session.url);
}
