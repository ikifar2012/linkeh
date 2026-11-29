import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { accountDeletions, profiles } from "@/db/schema";

const db = drizzle(env.DB);
export async function isAccountDeleting(userId: string) {
  const [row] = await db
    .select({ userId: accountDeletions.userId })
    .from(accountDeletions)
    .where(eq(accountDeletions.userId, userId))
    .limit(1);
  return Boolean(row);
}
export async function profileOwnerId(profileId: string) {
  const [row] = await db
    .select({ ownerId: profiles.ownerId })
    .from(profiles)
    .where(eq(profiles.id, profileId))
    .limit(1);
  return row?.ownerId ?? null;
}
