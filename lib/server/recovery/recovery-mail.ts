import { env } from "cloudflare:workers";
import { recoveryConfigured } from "./recovery-config";

const runtime = env as unknown as CloudflareEnv;

export async function sendRecoveryMail(to: string, subject: string, text: string, html: string) {
  if (!recoveryConfigured()) throw new Error("Recovery email is not configured.");
  const response = await fetch("https://nightmail.dev/v1/emails/send", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${runtime.NIGHTMAIL_API_KEY}`,
      "Content-Type": "application/json",
      "Idempotency-Key": crypto.randomUUID(),
    },
    body: JSON.stringify({ from: runtime.NIGHTMAIL_FROM, to: [to], subject, text, html }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Nightmail rejected the message (${response.status}).`);
}
