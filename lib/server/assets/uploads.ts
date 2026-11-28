import { env } from "cloudflare:workers";
import { and, eq, lt, notExists, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { accountDeletions, assetUploadLeases, assetUploadLimits, users } from "@/db/schema";

const db = drizzle(env.DB);
export async function reserveUploadLease(userId: string, leaseId: string) {
  const [lease] = await db
    .insert(assetUploadLeases)
    .select(
      db
        .select({
          id: sql<string>`${leaseId}`.as("id"),
          userId: users.id,
          startedAt: sql<number>`${Date.now()}`.as("startedAt"),
        })
        .from(users)
        .where(
          and(
            eq(users.id, userId),
            notExists(
              db
                .select({ userId: accountDeletions.userId })
                .from(accountDeletions)
                .where(eq(accountDeletions.userId, userId)),
            ),
          ),
        ),
    )
    .returning({ id: assetUploadLeases.id });
  return Boolean(lease);
}
export async function releaseUploadLease(leaseId: string) {
  await db.delete(assetUploadLeases).where(eq(assetUploadLeases.id, leaseId));
}

export async function takeUploadAllowance(userId: string, windowStart: number, limit: number) {
  const rows = await drizzle(env.DB)
    .insert(assetUploadLimits)
    .values({ userId, windowStart, uploadCount: 1 })
    .onConflictDoUpdate({
      target: assetUploadLimits.userId,
      set: {
        windowStart,
        uploadCount: sql`CASE WHEN ${assetUploadLimits.windowStart} < excluded.window_start THEN 1 ELSE ${assetUploadLimits.uploadCount} + 1 END`,
      },
      setWhere: or(
        lt(assetUploadLimits.windowStart, windowStart),
        and(
          eq(assetUploadLimits.windowStart, windowStart),
          lt(assetUploadLimits.uploadCount, limit),
        ),
      ),
    })
    .returning({ count: assetUploadLimits.uploadCount });
  return rows.length > 0;
}

export async function accountAcceptsUploads(userId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        eq(users.id, userId),
        notExists(
          db
            .select({ userId: accountDeletions.userId })
            .from(accountDeletions)
            .where(eq(accountDeletions.userId, userId)),
        ),
      ),
    )
    .limit(1);
  return Boolean(row);
}
