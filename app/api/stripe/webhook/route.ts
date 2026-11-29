import { env } from "cloudflare:workers";
import Stripe from "stripe";
import { stripeClient } from "@/lib/server/billing/billing-service";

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
      if (customer) {
        const session = object.object === "checkout.session" ? object : null;
        const state =
          session?.status === "complete"
            ? "complete"
            : session?.status === "expired"
              ? "expired"
              : undefined;
        await config.PAYMENT_WORKFLOW.create({
          params: {
            customerId: customer,
            ...(session?.metadata?.linkeh_order_id && state
              ? {
                  orderId: session.metadata.linkeh_order_id,
                  sessionId: session.id,
                  subscriptionId:
                    typeof session.subscription === "string"
                      ? session.subscription
                      : (session.subscription?.id ?? null),
                  state,
                }
              : {}),
          },
        });
      }
    }
  } catch (error) {
    console.error("Stripe webhook reconciliation failed", error);
    return new Response("Retry", { status: 500 });
  }
  return new Response("ok");
}
