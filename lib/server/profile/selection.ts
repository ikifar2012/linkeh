import { cache } from "react";
import { cookies } from "next/headers";
import { getFirstOwnedProfile, getOwnedProfile } from "@/lib/server/profile/selected";
export {
  getOwnedProfile,
  listOwnedProfiles,
  getHomeProfileDetails,
} from "@/lib/server/profile/selected";
export const SELECTED_PROFILE_COOKIE = "linkeh-profile";
export const getSelectedProfile = cache(async function getSelectedProfile(userId: string) {
  const id = (await cookies()).get(SELECTED_PROFILE_COOKIE)?.value;
  if (id) {
    const profile = await getOwnedProfile(userId, id);
    if (profile) return profile;
  }
  return getFirstOwnedProfile(userId);
});
