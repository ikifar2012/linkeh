import { env } from "cloudflare:workers";
import { z } from "zod";

const runtime = env as unknown as CloudflareEnv;

export const RECOVERY_COOKIE = runtime.APP_URL.startsWith("https://")
  ? "__Host-linkeh-recovery"
  : "linkeh-recovery";
export const RECOVERY_CONTEXT = "linkeh-passkey-recovery";
export const recoveryEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .email()
  .refine((email) => !email.endsWith("@passkey.invalid"));
export function recoveryConfigured() {
  return Boolean(runtime.NIGHTMAIL_API_KEY && runtime.NIGHTMAIL_FROM);
}
