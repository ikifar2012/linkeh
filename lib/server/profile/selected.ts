import { and, asc, eq, isNotNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { env } from "cloudflare:workers";
import { customDomains, profileDocuments, profiles } from "@/db/schema";
import { hasPaidAccess } from "@/lib/server/billing/billing-service";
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
export async function getHomeProfileDetails(profileId: string) {
  const [[document], [domain]] = await Promise.all([
    db.select().from(profileDocuments).where(eq(profileDocuments.profileId, profileId)).limit(1),
    db
      .select({ hostname: customDomains.hostname, ownerId: profiles.ownerId })
      .from(customDomains)
      .innerJoin(profiles, eq(customDomains.profileId, profiles.id))
      .where(
        and(
          eq(customDomains.profileId, profileId),
          eq(customDomains.status, "active"),
          isNotNull(customDomains.verifiedAt),
        ),
      )
      .limit(1),
  ]);
  return {
    document,
    domain:
      domain && (await hasPaidAccess(domain.ownerId)) ? { hostname: domain.hostname } : undefined,
  };
}
