import { and, eq, isNotNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { env } from "cloudflare:workers";
import { customDomains, profiles } from "@/db/schema";
import { hasPaidAccess } from "@/lib/server/billing/billing-service";
export async function findCustomDomainProfile(hostname: string) {
  const db = drizzle((env as unknown as CloudflareEnv).DB);
  const [domain] = await db
    .select({ username: profiles.username, ownerId: profiles.ownerId })
    .from(customDomains)
    .innerJoin(profiles, eq(customDomains.profileId, profiles.id))
    .where(
      and(
        eq(customDomains.hostname, hostname),
        eq(customDomains.status, "active"),
        isNotNull(customDomains.verifiedAt),
        eq(profiles.status, "active"),
      ),
    )
    .limit(1);
  if (!domain || !(await hasPaidAccess(domain.ownerId))) return undefined;
  return { username: domain.username };
}
