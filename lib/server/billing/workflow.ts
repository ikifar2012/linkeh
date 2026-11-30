import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";
import { recordCheckoutOutcome } from "@/lib/server/billing/workflow-records";
import { syncCustomer } from "@/lib/server/billing/billing-accounts";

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
        await recordCheckoutOutcome(this.env.DB, {
          orderId,
          sessionId,
          state,
          customerId,
          subscriptionId,
        });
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
