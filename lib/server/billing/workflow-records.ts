import { and, eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { billingOrders } from "@/db/schema";
export async function recordCheckoutOutcome(
  database: D1Database,
  data: {
    orderId: string;
    sessionId: string;
    state: "complete" | "expired";
    customerId: string;
    subscriptionId?: string | null;
  },
) {
  const { orderId, sessionId, state, customerId, subscriptionId } = data;
  await drizzle(database)
    .update(billingOrders)
    .set({
      state,
      stripeSessionId: sessionId,
      stripeSubscriptionId: subscriptionId ?? null,
      updatedAt: Date.now(),
    })
    .where(
      and(
        eq(billingOrders.id, orderId),
        eq(billingOrders.stripeCustomerId, customerId),
        inArray(billingOrders.state, ["creating", "open"]),
      ),
    );
}
