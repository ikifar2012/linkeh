import { env } from "cloudflare:workers";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import {
  customDomains,
  profileDocuments,
  profiles,
  recoveryEmails,
  shortLinks,
  users,
} from "@/db/schema";
import { requireAdmin } from "@/lib/server/admin/authorization";
import { domainClient } from "@/lib/server/domains/domain-service";

const db = drizzle(env.DB);

export async function getSupportAccount(userId: string) {
  await requireAdmin();
  if (!userId || userId.length > 128) return null;
  const [account] = await db
    .select({
      id: users.id,
      firstName: users.firstName,
      lastName: users.lastName,
      email: recoveryEmails.email,
      createdAt: users.createdAt,
    })
    .from(users)
    .leftJoin(recoveryEmails, eq(recoveryEmails.userId, users.id))
    .where(eq(users.id, userId))
    .limit(1);
  if (!account) return null;
  const pages = await db
    .select({
      id: profiles.id,
      username: profiles.username,
      status: profiles.status,
      analyticsEnabled: profiles.analyticsEnabled,
      publishedAt: profileDocuments.publishedAt,
      shortLinkCount: sql<number>`(select count(*) from ${shortLinks} where ${shortLinks.profileId} = ${profiles.id})`,
      activeShortLinkCount: sql<number>`(select count(*) from ${shortLinks} where ${shortLinks.profileId} = ${profiles.id} and ${shortLinks.active} = 1)`,
      domainId: customDomains.id,
      hostname: customDomains.hostname,
      domainStatus: customDomains.status,
      domainVerifiedAt: customDomains.verifiedAt,
      domainCreatedAt: customDomains.createdAt,
    })
    .from(profiles)
    .leftJoin(profileDocuments, eq(profileDocuments.profileId, profiles.id))
    .leftJoin(customDomains, eq(customDomains.profileId, profiles.id))
    .where(eq(profiles.ownerId, userId))
    .orderBy(profiles.createdAt, profiles.id);
  return { account, pages };
}

export async function checkSupportDomain(userId: string, domainId: string) {
  await requireAdmin();
  if (!domainId || domainId.length > 128 || !userId || userId.length > 128) return null;
  const [domain] = await db
    .select({ hostname: customDomains.hostname, verifiedAt: customDomains.verifiedAt })
    .from(customDomains)
    .innerJoin(profiles, eq(customDomains.profileId, profiles.id))
    .where(sql`${customDomains.id} = ${domainId} and ${profiles.ownerId} = ${userId}`)
    .limit(1);
  if (!domain) return null;
  if (!domain.verifiedAt)
    return {
      error:
        "Ownership has not been verified yet. Cloudflare connection details are available after verification.",
    } as const;
  try {
    const details = await domainClient().get(domain.hostname, {
      signal: AbortSignal.timeout(8000),
    });
    return {
      status: details.status,
      certificate: details.certificate.status,
      records: details.records,
      issues: details.issues,
    } as const;
  } catch (error) {
    console.error("Unable to check support domain", error);
    return {
      error: "Couldn’t retrieve Cloudflare status. Check the domain configuration and try again.",
    } as const;
  }
}
