import { cookies } from "next/headers";
import { and, asc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { env } from "cloudflare:workers";
import { profiles } from "@/db/schema";

const db = drizzle((env as unknown as CloudflareEnv).DB);
export const SELECTED_PROFILE_COOKIE = "linkeh-profile";

export async function getOwnedProfile(userId: string, profileId: string) {
  const [profile] = await db
    .select()
    .from(profiles)
    .where(and(eq(profiles.ownerId, userId), eq(profiles.id, profileId)))
    .limit(1);
  return profile ?? null;
}

export async function getSelectedProfile(userId: string) {
  const id = (await cookies()).get(SELECTED_PROFILE_COOKIE)?.value;
  if (id) {
    const profile = await getOwnedProfile(userId, id);
    if (profile) return profile;
  }
  const [profile] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.ownerId, userId))
    .orderBy(asc(profiles.createdAt), asc(profiles.id))
    .limit(1);
  return profile ?? null;
}
