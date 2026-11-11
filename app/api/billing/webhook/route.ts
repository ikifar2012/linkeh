import { NextResponse } from "next/server";
import { eq, lte } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { env } from "cloudflare:workers";
import { profiles, stripeWebhookEvents, subscriptions } from "@/db/schema";
import { verifyStripeSignature } from "@/lib/billing/stripe";

type StripeObject = Record<string, unknown>;
type StripeEvent = {
  id: string;
  created: number;
  type: string;
  data?: { object?: StripeObject };
};

const asString = (value: unknown) => (typeof value === "string" ? value : null);
const asMetadata = (value: unknown) =>
  value && typeof value === "object" ? (value as Record<string, unknown>) : undefined;
const asStripeId = (value: unknown) =>
  typeof value === "string" ? value : asString(asMetadata(value)?.id);

async function readWebhookPayload(request: Request): Promise<string | null> {
  const maxBytes = 1024 * 1024;
  if (Number(request.headers.get("content-length") ?? 0) > maxBytes || !request.body) return null;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let byteLength = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      byteLength += value.byteLength;
      if (byteLength > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } catch {
    await reader.cancel();
    return null;
  }
  const bytes = new Uint8Array(byteLength);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

async function getCurrentStripeSubscription(secret: string, subscriptionId: string) {
  const response = await fetch(
    `https://api.stripe.com/v1/subscriptions/${encodeURIComponent(subscriptionId)}`,
    { headers: { authorization: `Bearer ${secret}` } },
  );
  const subscription = (await response.json().catch(() => null)) as StripeObject | null;
  if (!response.ok || !subscription)
    throw new Error("Stripe could not confirm the current subscription state.");
  return subscription;
}

export async function POST(request: Request) {
  const runtime = env as unknown as CloudflareEnv;
  if (!runtime.STRIPE_WEBHOOK_SECRET || !runtime.STRIPE_SECRET_KEY)
    return NextResponse.json({ error: "Billing webhooks are not configured." }, { status: 503 });
  const payload = await readWebhookPayload(request);
  if (payload === null)
    return NextResponse.json(
      { error: "Webhook payload is too large or unreadable." },
      { status: 413 },
    );
  if (
    !(await verifyStripeSignature(
      payload,
      request.headers.get("stripe-signature"),
      runtime.STRIPE_WEBHOOK_SECRET,
    ))
  )
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 400 });

  let event: StripeEvent;
  try {
    const parsed = JSON.parse(payload) as Partial<StripeEvent>;
    if (
      typeof parsed.id !== "string" ||
      !/^evt_[\da-zA-Z]+$/.test(parsed.id) ||
      !Number.isSafeInteger(parsed.created) ||
      typeof parsed.type !== "string"
    )
      return NextResponse.json({ error: "Invalid event payload." }, { status: 400 });
    event = parsed as StripeEvent;
  } catch {
    return NextResponse.json({ error: "Invalid event payload." }, { status: 400 });
  }

  const object = event.data?.object;
  if (!object) return NextResponse.json({ received: true });
  const checkoutCompleted = event.type === "checkout.session.completed";
  const subscriptionEvent = event.type.startsWith("customer.subscription.");
  if (!checkoutCompleted && !subscriptionEvent) return NextResponse.json({ received: true });
  if (checkoutCompleted && object.mode !== "subscription")
    return NextResponse.json({ received: true });

  const db = drizzle(runtime.DB);
  const [alreadyProcessed] = await db
    .select({ eventId: stripeWebhookEvents.eventId })
    .from(stripeWebhookEvents)
    .where(eq(stripeWebhookEvents.eventId, event.id))
    .limit(1);
  if (alreadyProcessed) return NextResponse.json({ received: true, duplicate: true });

  const subscriptionId = checkoutCompleted ? asStripeId(object.subscription) : asString(object.id);
  if (!subscriptionId) return NextResponse.json({ received: true });

  let stripeSubscription: StripeObject;
  try {
    // Event payloads may be delivered out of order. Read Stripe's current
    // subscription so an old update cannot restore a canceled entitlement.
    stripeSubscription = await getCurrentStripeSubscription(
      runtime.STRIPE_SECRET_KEY,
      subscriptionId,
    );
  } catch {
    return NextResponse.json({ error: "Could not synchronize with Stripe." }, { status: 503 });
  }

  const [existingBySubscription] = await db
    .select({ profileId: subscriptions.profileId })
    .from(subscriptions)
    .where(eq(subscriptions.subscriptionId, subscriptionId))
    .limit(1);
  const eventMetadata = asMetadata(object.metadata);
  const canonicalMetadata = asMetadata(stripeSubscription.metadata);
  const profileId =
    asString(canonicalMetadata?.profileId) ??
    asString(eventMetadata?.profileId) ??
    asString(object.client_reference_id) ??
    existingBySubscription?.profileId ??
    null;
  if (!profileId) return NextResponse.json({ received: true });
  if (existingBySubscription && existingBySubscription.profileId !== profileId)
    return NextResponse.json(
      { error: "Subscription belongs to another profile." },
      { status: 400 },
    );

  const [profile] = await db
    .select({ id: profiles.id })
    .from(profiles)
    .where(eq(profiles.id, profileId))
    .limit(1);
  if (!profile) return NextResponse.json({ error: "Unknown profile." }, { status: 400 });

  const status = asString(stripeSubscription.status) ?? "inactive";
  const subscriptionItems = asMetadata(stripeSubscription.items)?.data;
  const firstItem = Array.isArray(subscriptionItems) ? asMetadata(subscriptionItems[0]) : undefined;
  const periodEnd = stripeSubscription.current_period_end ?? firstItem?.current_period_end;
  const currentPeriodEnd =
    typeof periodEnd === "number" && Number.isFinite(periodEnd) ? periodEnd * 1000 : null;
  const data = {
    profileId,
    provider: "stripe" as const,
    customerId: asStripeId(stripeSubscription.customer),
    subscriptionId,
    plan: status === "active" || status === "trialing" ? ("pro" as const) : ("free" as const),
    status,
    currentPeriodEnd,
    lastStripeEventCreated: event.created,
    updatedAt: Date.now(),
  };
  const now = Date.now();
  try {
    await db.batch([
      db
        .insert(stripeWebhookEvents)
        .values({ eventId: event.id, eventCreated: event.created, receivedAt: now })
        .onConflictDoNothing(),
      db
        .insert(subscriptions)
        .values({ id: crypto.randomUUID(), ...data })
        .onConflictDoUpdate({
          target: subscriptions.profileId,
          set: data,
          where: lte(subscriptions.lastStripeEventCreated, event.created),
        }),
      db
        .delete(stripeWebhookEvents)
        .where(lte(stripeWebhookEvents.receivedAt, now - 90 * 24 * 60 * 60 * 1000)),
    ]);
  } catch {
    return NextResponse.json({ error: "Could not save subscription state." }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
