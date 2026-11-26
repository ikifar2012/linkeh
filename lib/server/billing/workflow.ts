import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";
import { and, eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { billingOrders } from "@/db/schema";
import { syncCustomer } from "@/lib/server/billing";

export type PaymentEvent = {
  customerId: string;
  orderId?: string;
  sessionId?: string;
  subscriptionId?: string | null;
  state?: "complete" | "expired";
};

/** Stripe events can arrive more than once or out of order; each step is idempotent. */
export class PaymentWorkflow extends WorkflowEntrypoint<CloudflareEnv, PaymentEvent> {
  async run(event: WorkflowEvent<PaymentEvent>, step: WorkflowStep) {
    const data = event.payload;
    if (data.orderId && data.sessionId && data.state) {
      const { orderId, sessionId, state, customerId, subscriptionId } = data;
      await step.do("Record checkout outcome", async () => {
        await drizzle(this.env.DB)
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
      });
    }
    await step.do(
      "Reconcile subscription",
      { retries: { limit: 10, delay: "10 seconds", backoff: "exponential" } },
      async () => {
        await syncCustomer(data.customerId);
      },
    );
  }
}
