import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/server/auth";
import { env } from "cloudflare:workers";
import { and, eq, inArray, notExists, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import {
  accountDeletions,
  billingAccounts,
  billingOrders,
  recoveryEmails,
  users,
} from "@/db/schema";
import { getBillingAccount, syncCustomer } from "@/lib/server/billing/billing-accounts";
import { stripeClient } from "@/lib/server/billing/stripe-client";
import { isAdmin } from "@/lib/server/admin/access";
import { recoveryRateLimit } from "@/lib/server/recovery/recovery-rate-limit";

const db = drizzle(env.DB);
const activeStates = ["creating", "open"] as const;
type Order = typeof billingOrders.$inferSelect;

export async function verifiedBillingEmail(userId: string) {
  const [row] = await db
    .select({ email: recoveryEmails.email })
    .from(recoveryEmails)
    .where(eq(recoveryEmails.userId, userId))
    .limit(1);
  return row?.email ?? null;
}

export async function pendingOrder(userId: string): Promise<Order | undefined> {
  const [row] = await db
    .select()
    .from(billingOrders)
    .where(and(eq(billingOrders.userId, userId), inArray(billingOrders.state, activeStates)))
    .limit(1);
  return row;
}

/** Reserve the account in one SQL statement, serialized with the deletion lock. */
export async function reserveOrder(
  userId: string,
  email: string,
  priceId: string,
  interval: "month" | "year",
) {
  const now = Date.now();
  await db
    .insert(billingOrders)
    .select(
      db
        .select({
          id: sql<string>`${crypto.randomUUID()}`.as("id"),
          userId: users.id,
          email: sql<string>`${email}`.as("email"),
          priceId: sql<string>`${priceId}`.as("priceId"),
          interval: sql<"month" | "year">`${interval}`.as("interval"),
          state: sql<"creating">`'creating'`.as("state"),
          stripeCustomerId: sql<string | null>`null`.as("stripeCustomerId"),
          stripeSessionId: sql<string | null>`null`.as("stripeSessionId"),
          stripeSubscriptionId: sql<string | null>`null`.as("stripeSubscriptionId"),
          createdAt: sql<number>`${now}`.as("createdAt"),
          updatedAt: sql<number>`${now}`.as("updatedAt"),
        })
        .from(users)
        .innerJoin(recoveryEmails, eq(recoveryEmails.userId, users.id))
        .where(
          and(
            eq(users.id, userId),
            eq(recoveryEmails.email, email),
            notExists(
              db
                .select({ userId: accountDeletions.userId })
                .from(accountDeletions)
                .where(eq(accountDeletions.userId, users.id)),
            ),
          ),
        ),
    )
    .onConflictDoNothing();
  return pendingOrder(userId);
}

/** Reuse a customer only for the same account or a deleted account with the same verified email. */
async function customerForOrder(order: Order) {
  const stripe = stripeClient();
  const current = await getBillingAccount(order.userId);
  if (current) {
    await stripe.customers.update(
      current.stripeCustomerId,
      { email: order.email, metadata: { linkeh_user_id: order.userId, linkeh: "1" } },
      { idempotencyKey: `linkeh-email-${order.id}` },
    );
    return current.stripeCustomerId;
  }
  // Only reclaim a Linkeh customer after verifying its email and confirming its old account is gone.
  const candidates = [];
  for await (const candidate of stripe.customers.list({ email: order.email, limit: 100 })) {
    const ownerId = candidate.metadata.linkeh_user_id ?? candidate.metadata.userId;
    if (!ownerId) continue;
    if (ownerId !== order.userId && candidate.metadata.linkeh !== "1") continue;
    const [linked] = await db
      .select({ userId: billingAccounts.userId })
      .from(billingAccounts)
      .where(eq(billingAccounts.stripeCustomerId, candidate.id))
      .limit(1);
    if (linked && linked.userId !== order.userId) continue;
    if (ownerId !== order.userId) {
      const [owner] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.id, ownerId))
        .limit(1);
      if (owner) continue;
    }
    candidates.push(candidate);
  }
  if (candidates.length > 1) throw new Error("Multiple Stripe customers match this account");
  if (!candidates.length && Date.now() - order.createdAt > 23 * 60 * 60 * 1000)
    throw new Error("Checkout creation needs manual reconciliation");
  const customer =
    candidates[0] ??
    (await stripe.customers.create(
      { email: order.email, metadata: { linkeh_user_id: order.userId, linkeh: "1" } },
      { idempotencyKey: `linkeh-customer-${order.id}` },
    ));
  if (candidates[0])
    await stripe.customers.update(
      customer.id,
      { email: order.email, metadata: { linkeh_user_id: order.userId, linkeh: "1" } },
      { idempotencyKey: `linkeh-email-${order.id}` },
    );
  await db
    .insert(billingAccounts)
    .values({
      userId: order.userId,
      stripeCustomerId: customer.id,
      status: "inactive",
      updatedAt: Date.now(),
    })
    .onConflictDoNothing({ target: billingAccounts.userId });
  const saved = await getBillingAccount(order.userId);
  if (!saved || saved.stripeCustomerId !== customer.id)
    throw new Error("Billing customer mapping conflict");
  return customer.id;
}

/** Resolve a recorded session; terminal sessions release the unique reservation. */
export async function reconcileOrder(order: Order) {
  const stripe = stripeClient();
  if (!order.stripeSessionId) return order;
  const session = await stripe.checkout.sessions.retrieve(order.stripeSessionId);
  if (session.status === "complete" || session.status === "expired") {
    await db
      .update(billingOrders)
      .set({
        state: session.status === "complete" ? "complete" : "expired",
        stripeSubscriptionId:
          typeof session.subscription === "string"
            ? session.subscription
            : (session.subscription?.id ?? null),
        updatedAt: Date.now(),
      })
      .where(and(eq(billingOrders.id, order.id), inArray(billingOrders.state, activeStates)));
    if (order.stripeCustomerId) await syncCustomer(order.stripeCustomerId);
    return { ...order, state: session.status } as Order;
  }
  return order;
}

export async function createOrResumeCheckout(order: Order, appUrl: string) {
  const stripe = stripeClient();
  const customer = await customerForOrder(order);
  await db
    .update(billingOrders)
    .set({ stripeCustomerId: customer, updatedAt: Date.now() })
    .where(eq(billingOrders.id, order.id));
  await syncCustomer(customer);
  for await (const subscription of stripe.subscriptions.list({
    customer,
    status: "all",
    limit: 100,
  })) {
    if (!["canceled", "incomplete_expired"].includes(subscription.status)) {
      // Keep the reservation until its Checkout session is resolved. Another request
      // may still be creating that session, even if this request has not seen its ID.
      return { kind: "subscription" as const };
    }
  }
  if (order.stripeSessionId) {
    const session = await stripe.checkout.sessions.retrieve(order.stripeSessionId);
    if (session.status === "open" && session.url)
      return { kind: "checkout" as const, url: session.url };
    return { kind: "retry" as const };
  }
  // A response can be lost after Stripe creates the session. Recover by metadata first.
  const matching = [];
  let otherOpen = false;
  for await (const session of stripe.checkout.sessions.list({ customer, limit: 100 })) {
    if (session.metadata?.linkeh_order_id === order.id) matching.push(session);
    else if (session.mode === "subscription" && session.status === "open") otherOpen = true;
  }
  if (matching.length > 1) throw new Error("Multiple Checkout sessions for one order");
  if (!matching.length && otherOpen)
    throw new Error("Another checkout is already open for this customer");
  if (!matching.length && Date.now() - order.createdAt > 23 * 60 * 60 * 1000)
    throw new Error("Checkout creation needs manual reconciliation");
  const session =
    matching[0] ??
    (await stripe.checkout.sessions.create(
      {
        mode: "subscription",
        customer,
        line_items: [{ price: order.priceId, quantity: 1 }],
        metadata: { linkeh_order_id: order.id },
        success_url: `${appUrl}/dashboard/billing?success=1`,
        cancel_url: `${appUrl}/dashboard/billing?canceled=1`,
      },
      { idempotencyKey: `linkeh-checkout-${order.id}` },
    ));
  await db
    .update(billingOrders)
    .set({
      stripeSessionId: session.id,
      stripeSubscriptionId:
        typeof session.subscription === "string"
          ? session.subscription
          : (session.subscription?.id ?? null),
      state:
        session.status === "complete"
          ? "complete"
          : session.status === "expired"
            ? "expired"
            : "open",
      updatedAt: Date.now(),
    })
    .where(and(eq(billingOrders.id, order.id), inArray(billingOrders.state, activeStates)));
  if (session.status !== "open" || !session.url) return { kind: "retry" as const };
  return { kind: "checkout" as const, url: session.url };
}

const config = env as unknown as CloudflareEnv;
async function account() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login?next=/dashboard/billing");
  return session.user;
}
export async function checkout(form: FormData) {
  const user = await account();
  if (isAdmin(user.id)) redirect("/dashboard/billing");
  if (!(await recoveryRateLimit("checkout", user.id, 12, 60 * 60_000)))
    redirect("/dashboard/billing?error=rate_limit");
  const interval = form.get("interval") === "year" ? "year" : "month";
  const priceId =
    interval === "year" ? config.STRIPE_YEARLY_PRICE_ID : config.STRIPE_MONTHLY_PRICE_ID;
  if (!priceId || !config.APP_URL) redirect("/dashboard/billing?error=configuration");
  const email = await verifiedBillingEmail(user.id);
  if (!email) redirect("/recovery/setup?next=%2Fdashboard%2Fbilling");
  let destination: string | null = null;
  try {
    const stripe = stripeClient();
    const price = await stripe.prices.retrieve(priceId);
    if (
      !price.active ||
      price.currency !== "cad" ||
      price.unit_amount !== (interval === "year" ? 3000 : 350) ||
      price.recurring?.interval !== interval ||
      price.recurring.interval_count !== 1
    )
      throw new Error("Stripe price configuration does not match displayed pricing");
    let order = await pendingOrder(user.id);
    if (order) {
      order = await reconcileOrder(order);
      if (order.state === "complete" || order.state === "expired") order = undefined;
    }
    // Avoid reserving a checkout for a customer who already has a subscription.
    // The reservation still guards the actual creation against concurrent requests.
    if (!order) {
      const billing = await getBillingAccount(user.id);
      if (billing) {
        for await (const subscription of stripe.subscriptions.list({
          customer: billing.stripeCustomerId,
          status: "all",
          limit: 100,
        })) {
          if (!["canceled", "incomplete_expired"].includes(subscription.status)) {
            destination = "/dashboard/billing?existing=1";
            break;
          }
        }
      }
    }
    if (!order && !destination) order = await reserveOrder(user.id, email, priceId, interval);
    if (destination) {
      /* Existing subscription can be managed in the portal. */
    } else if (!order) destination = "/dashboard/billing?error=deletion";
    else if (order.interval !== interval) destination = "/dashboard/billing?error=open_checkout";
    else {
      const result = await createOrResumeCheckout(order, config.APP_URL);
      destination =
        result.kind === "checkout"
          ? result.url
          : result.kind === "subscription"
            ? "/dashboard/billing?existing=1"
            : "/dashboard/billing?error=retry";
    }
  } catch (error) {
    console.error("Unable to start Stripe checkout", error);
    destination = "/dashboard/billing?error=checkout";
  }
  redirect(destination);
}
export async function portal() {
  const user = await account();
  if (!(await recoveryRateLimit("billing-portal", user.id, 12, 60 * 60_000)))
    redirect("/dashboard/billing?error=rate_limit");
  const row = await getBillingAccount(user.id);
  if (!row || !config.APP_URL) redirect("/dashboard/billing");
  const session = await stripeClient().billingPortal.sessions.create({
    customer: row.stripeCustomerId,
    return_url: `${config.APP_URL}/dashboard/billing`,
  });
  redirect(session.url);
}

export async function cancelCheckout() {
  const user = await account();
  if (!(await recoveryRateLimit("checkout-cancel", user.id, 12, 60 * 60_000)))
    redirect("/dashboard/billing?error=rate_limit");
  const order = await pendingOrder(user.id);
  if (!order?.stripeSessionId) redirect("/dashboard/billing?error=checkout");
  let canceled = false;
  try {
    const stripe = stripeClient();
    const session = await stripe.checkout.sessions.retrieve(order.stripeSessionId);
    if (session.status === "open")
      await stripe.checkout.sessions.expire(
        session.id,
        {},
        { idempotencyKey: `linkeh-expire-${order.id}` },
      );
    const updated = await reconcileOrder(order);
    canceled = updated.state === "expired";
  } catch (error) {
    console.error("Unable to close checkout", error);
  }
  redirect(canceled ? "/dashboard/billing?canceled=1" : "/dashboard/billing?error=checkout");
}
