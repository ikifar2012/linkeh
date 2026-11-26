import { env } from "cloudflare:workers";
import Stripe from "stripe";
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
      event.type === "checkout.session.completed" ||
      event.type === "checkout.session.async_payment_succeeded" ||
      event.type === "checkout.session.async_payment_failed"
    ) {
      const object = event.data.object as Stripe.Subscription | Stripe.Checkout.Session;
      const customer = typeof object.customer === "string" ? object.customer : object.customer?.id;
      if (customer) await syncCustomer(customer);
    }
  } catch (error) {
    console.error("Stripe webhook reconciliation failed", error);
    return new Response("Retry", { status: 500 });
  }
  return new Response("ok");
}
