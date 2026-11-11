"use server";

import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { env } from "cloudflare:workers";
import { profiles, subscriptions } from "@/db/schema";
import { getProfileEntitlements } from "@/lib/billing/entitlements";
import { auth } from "@/lib/server/auth";

type BillingActionResult = { ok: true; url: string } | { ok: false; error: string };

async function getBillingContext() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { ok: false as const, error: "Sign in first." };
  const runtime = env as unknown as CloudflareEnv & {
    STRIPE_PRICE_ID?: string;
    APP_URL: string;
  };
  const db = drizzle(runtime.DB);
  const [profile] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.ownerId, session.user.id))
    .limit(1);
  if (!profile) return { ok: false as const, error: "Create a profile before upgrading." };
  const [subscription] = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.profileId, profile.id))
    .limit(1);
  return { ok: true as const, runtime, session, profile, subscription };
}

export async function startCheckout(): Promise<BillingActionResult> {
  const context = await getBillingContext();
  if (!context.ok) return { ok: false, error: context.error };
  const { runtime, session, profile, subscription } = context;
  if (!runtime.STRIPE_SECRET_KEY || !runtime.STRIPE_PRICE_ID || !runtime.STRIPE_WEBHOOK_SECRET)
    return { ok: false, error: "Paid plans are not configured yet." };
  if (
    subscription &&
    ["active", "trialing", "past_due", "unpaid", "incomplete", "paused"].includes(
      subscription.status,
    )
  )
    return {
      ok: false,
      error: "You already have a subscription. Manage it from your billing portal.",
    };
  const form = new URLSearchParams({
    mode: "subscription",
    "line_items[0][price]": runtime.STRIPE_PRICE_ID,
    "line_items[0][quantity]": "1",
    success_url: `${runtime.APP_URL}/dashboard/billing?success=1`,
    cancel_url: `${runtime.APP_URL}/dashboard/billing?canceled=1`,
    client_reference_id: profile.id,
    "metadata[profileId]": profile.id,
    "subscription_data[metadata][profileId]": profile.id,
  });
  if (subscription?.customerId) form.set("customer", subscription.customerId);
  else if (!session.user.email.endsWith("@passkey.invalid"))
    form.set("customer_email", session.user.email);
  try {
    const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        authorization: `Bearer ${runtime.STRIPE_SECRET_KEY}`,
        "content-type": "application/x-www-form-urlencoded",
      },
      body: form,
    });
    const result = (await response.json()) as { url?: string };
    if (!response.ok || !result.url)
      return { ok: false, error: "Could not start checkout. Check Stripe configuration." };
    return { ok: true, url: result.url };
  } catch {
    return { ok: false, error: "Could not reach billing. Try again later." };
  }
}

export async function openBillingPortal(): Promise<BillingActionResult> {
  const context = await getBillingContext();
  if (!context.ok) return { ok: false, error: context.error };
  const { runtime, subscription } = context;
  if (!runtime.STRIPE_SECRET_KEY) return { ok: false, error: "Billing is not configured yet." };
  if (!subscription?.customerId)
    return { ok: false, error: "No billing customer exists for this account." };
  try {
    const response = await fetch("https://api.stripe.com/v1/billing_portal/sessions", {
      method: "POST",
      headers: {
        authorization: `Bearer ${runtime.STRIPE_SECRET_KEY}`,
        "content-type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        customer: subscription.customerId,
        return_url: `${runtime.APP_URL}/dashboard/billing`,
      }),
    });
    const result = (await response.json()) as { url?: string };
    if (!response.ok || !result.url)
      return { ok: false, error: "Could not open billing portal. Try again later." };
    return { ok: true, url: result.url };
  } catch {
    return { ok: false, error: "Could not reach billing. Try again later." };
  }
}

export async function loadBillingState() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const db = drizzle(env.DB);
  const runtime = env as unknown as CloudflareEnv;
  const configured = Boolean(
    runtime.STRIPE_SECRET_KEY && runtime.STRIPE_PRICE_ID && runtime.STRIPE_WEBHOOK_SECRET,
  );
  const [profile] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.ownerId, session.user.id))
    .limit(1);
  if (!profile)
    return {
      plan: "free" as const,
      status: "inactive",
      currentPeriodEnd: null,
      canManage: false,
      configured,
      hasProfile: false,
    };
  const [subscription] = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.profileId, profile.id))
    .limit(1);
  const entitlements = await getProfileEntitlements(db, profile.id);
  return {
    plan: entitlements.plan,
    status: subscription?.status ?? "inactive",
    currentPeriodEnd: subscription?.currentPeriodEnd ?? null,
    canManage: Boolean(subscription?.customerId),
    configured,
    hasProfile: true,
  };
}
