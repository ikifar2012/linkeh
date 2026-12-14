import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { env } from "cloudflare:workers";
import { profileDocuments, profiles } from "@/db/schema";
export async function findPublishedProfile(username: string) {
  const db = drizzle((env as unknown as CloudflareEnv).DB);
  const [row] = await db
    .select({
      profile: { username: profiles.username, analyticsEnabled: profiles.analyticsEnabled },
      document: {
        publishedJson: profileDocuments.publishedJson,
        publishedAt: profileDocuments.publishedAt,
      },
    })
    .from(profiles)
    .innerJoin(profileDocuments, eq(profileDocuments.profileId, profiles.id))
    .where(and(eq(profiles.username, username), eq(profiles.status, "active")))
    .limit(1);
  return row;
}
