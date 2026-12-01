interface CloudflareEnv extends Cloudflare.Env {
  BETTER_AUTH_SECRET: string;
  PAYMENT_WORKFLOW: Workflow<import("@/lib/server/billing/workflow").PaymentEvent>;
  ADMIN_USER_IDS?: string;
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  STRIPE_MONTHLY_PRICE_ID?: string;
  STRIPE_YEARLY_PRICE_ID?: string;
  MEDIA_BASE_URL?: string;
  PRIVACY_OPERATOR_NAME?: string;
  PRIVACY_CONTACT_EMAIL?: string;
  NIGHTMAIL_API_KEY?: string;
  NIGHTMAIL_FROM?: string;
  DOMAIN_CONNECT_PRIVATE_KEY?: string;
  DOMAIN_CONNECT_KEY_HOST?: string;
  CLOUDFLARE_API_TOKEN?: string;
  CLOUDFLARE_ZONE_ID?: string;
  CLOUDFLARE_CNAME_TARGET?: string;
  HARK_WEBHOOK_URL?: string;
  HARK_SIGNUP_QUEUE: Queue<import("@/lib/server/notifications/hark-signup").HarkSignupMessage>;
}
