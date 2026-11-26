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
import { getBillingAccount, stripeClient, syncCustomer } from "./index";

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
        .innerJoin(recoveryEmails, eq(recoveryEmails.userId, users.id))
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
      await db
        .update(billingOrders)
        .set({ state: "complete", stripeSubscriptionId: subscription.id, updatedAt: Date.now() })
        .where(and(eq(billingOrders.id, order.id), eq(billingOrders.state, "creating")));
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
