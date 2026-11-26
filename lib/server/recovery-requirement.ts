import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { recoveryEmails } from "@/db/schema";
import { env } from "cloudflare:workers";
import { recoveryConfigured } from "@/lib/server/recovery";

/** Existing accounts remain manageable if the email provider is not configured. */
export async function recoverySetupRequired(userId: string) {
  if (!recoveryConfigured()) return false;
  const [verified] = await drizzle(env.DB)
    .select({ userId: recoveryEmails.userId })
    .from(recoveryEmails)
    .where(eq(recoveryEmails.userId, userId))
    .limit(1);
  return !verified;
}

export function safeRecoveryReturn(value: string | null | undefined) {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/dashboard";
  try {
    const target = new URL(value, "https://linkeh.invalid");
    if (
      target.origin !== "https://linkeh.invalid" ||
      !(target.pathname === "/dashboard" || target.pathname.startsWith("/dashboard/"))
    )
      return "/dashboard";
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return "/dashboard";
  }
}
