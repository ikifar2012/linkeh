import { and, asc, eq, isNotNull, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { env } from "cloudflare:workers";
import { customDomains, profileDocuments, profiles } from "@/db/schema";
import { profileHasPaidAccess } from "@/lib/server/billing/paid-access";
const db = drizzle(env.DB);

export async function getOwnedProfile(userId: string, profileId: string) {
  const [profile] = await db
    .select()
    .from(profiles)
    .where(and(eq(profiles.ownerId, userId), eq(profiles.id, profileId)))
    .limit(1);
  return profile ?? null;
}

export async function getFirstOwnedProfile(userId: string) {
  const [profile] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.ownerId, userId))
    .orderBy(asc(profiles.createdAt), asc(profiles.id))
    .limit(1);
  return profile ?? null;
}
export async function listOwnedProfiles(userId: string) {
  return db
    .select()
    .from(profiles)
    .where(eq(profiles.ownerId, userId))
    .orderBy(asc(profiles.createdAt), asc(profiles.id));
}
export async function getHomeProfileDetails(userId: string, profileId: string) {
  const [row] = await db
    .select({
      published: sql<number>`${profiles.status} = 'active' and ${profileDocuments.publishedJson} is not null`,
      json: sql<string>`case when ${profiles.status} = 'active' then coalesce(${profileDocuments.publishedJson}, ${profileDocuments.draftJson}) else ${profileDocuments.draftJson} end`,
      hostname: customDomains.hostname,
    })
    .from(profiles)
    .innerJoin(profileDocuments, eq(profileDocuments.profileId, profiles.id))
    .leftJoin(
      customDomains,
      and(
        eq(customDomains.profileId, profiles.id),
        eq(customDomains.status, "active"),
        isNotNull(customDomains.verifiedAt),
        profileHasPaidAccess(),
      ),
    )
    .where(and(eq(profiles.id, profileId), eq(profiles.ownerId, userId)))
    .limit(1);
  return row;
}
