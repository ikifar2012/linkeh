import { and, eq, ne } from "drizzle-orm";
import { customDomains, type profiles } from "@/db/schema";
import { isAccountDeleting } from "@/lib/server/account/queries";
import { hasPaidAccess, profileHasPaidAccess } from "@/lib/server/billing/paid-access";
import { recoverySetupRequired } from "@/lib/server/recovery/requirement";
import { writableProfileExists } from "@/lib/server/profile/ownership";

type OwnedProfile = typeof profiles.$inferSelect;

// Call only after resolving the profile for the authenticated owner. Management
// of an existing domain must still allow removal when a subscription expires.
export async function domainSetupError(profile: OwnedProfile) {
  if (profile.status !== "active") return "Domain setup requires an active page.";
  if (!(await hasPaidAccess(profile.ownerId)))
    return "Custom domains are not available on your plan.";
  if (await recoverySetupRequired(profile.ownerId))
    return "Verify your recovery email before making changes.";
  if (await isAccountDeleting(profile.ownerId))
    return "Domain setup is unavailable while account deletion is in progress.";
  return null;
}

export function accessibleSetupDomain(profile: OwnedProfile, domainId: string) {
  return and(
    eq(customDomains.id, domainId),
    eq(customDomains.profileId, profile.id),
    ne(customDomains.status, "disabled"),
    writableProfileExists(profile.ownerId, profile.id, profileHasPaidAccess()),
  );
}
