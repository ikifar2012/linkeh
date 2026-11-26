import { env } from "cloudflare:workers";
import Stripe from "stripe";
import { and, eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { billingOrders } from "@/db/schema";
import { stripeClient, syncCustomer } from "@/lib/server/billing";

export async function POST(request: Request) {
  const config = env as unknown as CloudflareEnv;
  const signature = request.headers.get("stripe-signature");
  if (!signature || !config.STRIPE_WEBHOOK_SECRET)
    return new Response("Webhook unavailable", { status: 400 });
  let event: Stripe.Event;
  try {
    event = await stripeClient().webhooks.constructEventAsync(
      await request.text(),
      signature,
      config.STRIPE_WEBHOOK_SECRET,
      undefined,
      Stripe.createSubtleCryptoProvider(),
    );
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }
  try {
    if (
      event.type.startsWith("customer.subscription.") ||
      event.type === "checkout.session.expired" ||
      event.type === "checkout.session.completed" ||
      event.type === "checkout.session.async_payment_succeeded" ||
      event.type === "checkout.session.async_payment_failed"
    ) {
      const object = event.data.object as Stripe.Subscription | Stripe.Checkout.Session;
      const customer = typeof object.customer === "string" ? object.customer : object.customer?.id;
      if (object.object === "checkout.session" && object.metadata?.linkeh_order_id && customer) {
        const state =
          object.status === "expired"
            ? "expired"
            : object.status === "complete"
              ? "complete"
              : null;
        if (state)
          await drizzle(env.DB)
            .update(billingOrders)
            .set({
              state,
              stripeSessionId: object.id,
              stripeSubscriptionId:
                typeof object.subscription === "string"
                  ? object.subscription
                  : (object.subscription?.id ?? null),
              updatedAt: Date.now(),
            })
            .where(
              and(
                eq(billingOrders.id, object.metadata.linkeh_order_id),
                eq(billingOrders.stripeCustomerId, customer),
                inArray(billingOrders.state, ["creating", "open"]),
              ),
            );
      }
      if (customer) await syncCustomer(customer);
    }
  } catch (error) {
    console.error("Stripe webhook reconciliation failed", error);
    return new Response("Retry", { status: 500 });
  }
  return new Response("ok");
}
