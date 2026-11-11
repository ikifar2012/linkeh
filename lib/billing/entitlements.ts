import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { subscriptions } from "@/db/schema";

type Database = ReturnType<typeof drizzle>;
export type Plan = "free" | "pro";
export type Entitlements = {
  plan: Plan;
  customDomains: boolean;
  advancedThemes: boolean;
  analytics: boolean;
};

export async function getProfileEntitlements(
  db: Database,
  profileId: string,
): Promise<Entitlements> {
  const [subscription] = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.profileId, profileId))
    .limit(1);
  const active =
    subscription?.plan === "pro" &&
    ["active", "trialing"].includes(subscription.status) &&
    (!subscription.currentPeriodEnd || subscription.currentPeriodEnd > Date.now());
  return {
    plan: active ? "pro" : "free",
    customDomains: active,
    advancedThemes: active,
    analytics: active,
  };
}
