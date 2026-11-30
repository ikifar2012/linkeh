import { env } from "cloudflare:workers";
import { recoveryConfigured } from "./recovery-config";

const runtime = env as unknown as CloudflareEnv;

export async function sendRecoveryMail(to: string, subject: string, text: string, html: string) {
  if (!recoveryConfigured()) throw new Error("Recovery email is not configured.");
  let response: Response;
  try {
    response = await fetch("https://nightmail.dev/v1/emails/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${runtime.NIGHTMAIL_API_KEY}`,
        "Content-Type": "application/json",
        "Idempotency-Key": crypto.randomUUID(),
      },
      body: JSON.stringify({ from: runtime.NIGHTMAIL_FROM, to: [to], subject, text, html }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    console.error("Recovery email: Nightmail request failed", {
      kind: error instanceof Error && error.name === "TimeoutError" ? "timeout" : "network",
    });
    throw error;
  }
  if (!response.ok) {
    let code: string | undefined;
    try {
      const body: unknown = await response.json();
      if (body && typeof body === "object" && "error" in body) {
        const error = body.error;
        if (
          error &&
          typeof error === "object" &&
          "code" in error &&
          typeof error.code === "string" &&
          /^[A-Z][A-Z0-9_]{0,63}$/.test(error.code)
        ) {
          code = error.code;
        }
      }
    } catch {
      // A non-JSON response still provides a useful HTTP status.
    }
    console.error("Recovery email: Nightmail rejected request", { status: response.status, code });
    throw new Error(`Nightmail rejected the message (${response.status}).`);
  }
}
