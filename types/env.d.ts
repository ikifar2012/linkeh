interface CloudflareEnv extends Cloudflare.Env {
  BETTER_AUTH_SECRET: string;
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  STRIPE_PRICE_ID?: string;
  MEDIA_BASE_URL?: string;
}
