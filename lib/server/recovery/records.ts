import { and, eq, exists, gt, like, lt, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { env } from "cloudflare:workers";
import { rateLimits, recoveryEmails, recoveryTokens } from "@/db/schema";
const db = drizzle(env.DB);
export async function pruneRecoveryLimits(before: number) {
  await db
    .delete(rateLimits)
    .where(and(like(rateLimits.key, "recovery:%"), lt(rateLimits.lastRequest, before)));
}
export async function incrementRecoveryLimit(key: string, now: number, windowMs: number) {
  const [row] = await db
    .insert(rateLimits)
    .values({ id: crypto.randomUUID(), key, count: 1, lastRequest: now })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`CASE WHEN ${rateLimits.lastRequest} <= ${now - windowMs} THEN 1 ELSE ${rateLimits.count} + 1 END`,
        lastRequest: sql`CASE WHEN ${rateLimits.lastRequest} <= ${now - windowMs} THEN excluded.last_request ELSE ${rateLimits.lastRequest} END`,
      },
    })
    .returning({ count: rateLimits.count });
  return row;
}
export async function findRecoveryTokenUser(hash: string) {
  const [row] = await db
    .select({ userId: recoveryTokens.userId })
    .from(recoveryTokens)
    .innerJoin(
      recoveryEmails,
      and(
        eq(recoveryEmails.userId, recoveryTokens.userId),
        eq(recoveryEmails.email, recoveryTokens.email),
      ),
    )
    .where(and(eq(recoveryTokens.tokenHash, hash), gt(recoveryTokens.expiresAt, Date.now())))
    .limit(1);
  return row ?? null;
}
export async function consumeRecoveryTokenRecord(hash: string, userId: string) {
  const rows = await db
    .delete(recoveryTokens)
    .where(
      and(
        eq(recoveryTokens.tokenHash, hash),
        eq(recoveryTokens.userId, userId),
        gt(recoveryTokens.expiresAt, Date.now()),
        exists(
          db
            .select({ userId: recoveryEmails.userId })
            .from(recoveryEmails)
            .where(
              and(
                eq(recoveryEmails.userId, recoveryTokens.userId),
                eq(recoveryEmails.email, recoveryTokens.email),
              ),
            ),
        ),
      ),
    )
    .returning({ userId: recoveryTokens.userId });
  return rows.length > 0;
}
export async function hasRecoveryEmail(userId: string) {
  const [row] = await db
    .select({ userId: recoveryEmails.userId })
    .from(recoveryEmails)
    .where(eq(recoveryEmails.userId, userId))
    .limit(1);
  return Boolean(row);
}
