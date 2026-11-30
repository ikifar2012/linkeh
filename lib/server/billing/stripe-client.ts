import { env } from "cloudflare:workers";
import Stripe from "stripe";

const config = env as unknown as CloudflareEnv;

export function stripeClient() {
  if (!config.STRIPE_SECRET_KEY) throw new Error("Stripe is not configured");
  return new Stripe(config.STRIPE_SECRET_KEY, { httpClient: Stripe.createFetchHttpClient() });
}
