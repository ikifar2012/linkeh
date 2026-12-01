import vinextWorker from "vinext/server/fetch-handler";
import { negotiateHtmlResponse } from "./lib/server/seo/markdown";
import { createHarkSignupNotification, type HarkSignupMessage } from "./lib/server/notifications/hark-signup";
export * from "vinext/server/fetch-handler";
export { PaymentWorkflow } from "./lib/server/billing/workflow";

interface WorkersBuildEvent {
  type?: string;
  source?: { workerName?: string };
  payload?: {
    buildUuid?: string;
    status?: string;
    buildOutcome?: string | null;
    stoppedAt?: string | null;
    buildTriggerMetadata?: {
      branch?: string;
      commitHash?: string;
      commitMessage?: string;
      author?: string;
    };
  };
}

type HarkQueueMessage = WorkersBuildEvent | HarkSignupMessage;

function describeBuildEvent(event: WorkersBuildEvent) {
  const outcome = event.payload?.buildOutcome ?? event.payload?.status ?? "unknown";
  const status = event.type?.split(".").at(-1) ?? outcome;
  const details = event.payload?.buildTriggerMetadata;
  const commit = details?.commitHash?.slice(0, 7);
  const lines = [`Production deployment ${status}.`];

  if (commit) lines.push(`Commit: ${commit}`);
  if (details?.commitMessage) lines.push(`Change: ${details.commitMessage}`);
  if (details?.author) lines.push(`Author: ${details.author}`);

  return {
    body: lines.join("\n"),
    idempotencyKey: `linkeh-${event.payload?.buildUuid ?? "build"}-${status}`,
  };
}

export async function queue(batch: MessageBatch<HarkQueueMessage>, env: CloudflareEnv) {
  for (const message of batch.messages) {
    const event = message.body;
    const eventType = event.type ?? "";
    let notification: { body: string; idempotencyKey: string };

    if (eventType === "linkeh.user.signup") {
      const signup = event as HarkSignupMessage;
      if (!signup.payload?.userId || !signup.payload.name) {
        console.error("Ignoring malformed Hark signup notification.");
        message.ack();
        continue;
      }
      notification = createHarkSignupNotification(signup.payload, env.APP_URL);
    } else {
      const buildEvent = event as WorkersBuildEvent;
      const branch = buildEvent.payload?.buildTriggerMetadata?.branch;

      // The subscription is scoped to this Worker, but only main is production.
      if (
        !eventType.startsWith("cf.workersBuilds.worker.build.") ||
        !["succeeded", "failed", "canceled"].some((state) => eventType.endsWith(state)) ||
        (branch && branch !== "main")
      ) {
        message.ack();
        continue;
      }
      notification = describeBuildEvent(buildEvent);
    }

    if (!env.HARK_WEBHOOK_URL) {
      console.error("HARK_WEBHOOK_URL is missing; retrying the production build alert.");
      message.retry({ delaySeconds: 60 });
      continue;
    }

    try {
      const response = await fetch(env.HARK_WEBHOOK_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": notification.idempotencyKey,
        },
        body: JSON.stringify({ title: "Linkeh production", body: notification.body }),
      });

      if (!response.ok) {
        throw new Error(`Hark returned HTTP ${response.status}.`);
      }
      message.ack();
    } catch (error) {
      console.error("Could not deliver the production build alert to Hark.", error);
      message.retry({ delaySeconds: 60 });
    }
  }
}

export default {
  ...vinextWorker,
  async fetch(request: Request, env: CloudflareEnv, ctx: ExecutionContext) {
    const response = await vinextWorker.fetch(request, env, ctx);
    return negotiateHtmlResponse(response, request.headers.get("accept"));
  },
  queue,
};
