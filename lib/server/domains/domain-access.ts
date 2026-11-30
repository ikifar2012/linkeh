import { profileOwnerId } from "@/lib/server/account/queries";
import { hasPaidAccess } from "@/lib/server/billing/paid-access";

// Removal stays available after a subscription ends.
export async function hasDomainAccess(profileId: string): Promise<boolean> {
  const ownerId = await profileOwnerId(profileId);
  return ownerId ? hasPaidAccess(ownerId) : false;
}
