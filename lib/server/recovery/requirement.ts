import { cache } from "react";
import { hasRecoveryEmail } from "@/lib/server/recovery/records";
import { recoveryConfigured } from "@/lib/server/recovery/recovery-config";

/** Existing accounts remain manageable if the email provider is not configured. */
export const recoverySetupRequired = cache(async function recoverySetupRequired(userId: string) {
  if (!recoveryConfigured()) return false;
  return !(await hasRecoveryEmail(userId));
});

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
