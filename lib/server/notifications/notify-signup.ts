import { env } from "cloudflare:workers";
import { getRequestExecutionContext } from "vinext/shims/request-context";
import type { HarkSignupMessage } from "./hark-signup";

export async function notifySignup(userId: string, name: string) {
  try {
    const message: HarkSignupMessage = {
      type: "linkeh.user.signup",
      payload: { userId, name: name || "New creator" },
    };
    const enqueue = (env as unknown as CloudflareEnv).HARK_SIGNUP_QUEUE.send(message).catch(() =>
      console.error("Could not enqueue signup notification."),
    );
    const context = getRequestExecutionContext();
    if (context) context.waitUntil(enqueue);
    else await enqueue;
  } catch {
    console.error("Could not prepare signup notification.");
  }
}
