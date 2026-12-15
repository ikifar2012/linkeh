import { and, eq, exists, notExists, type SQL } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { env } from "cloudflare:workers";
import { accountDeletions, profiles, recoveryEmails } from "@/db/schema";
import { recoveryConfigured } from "@/lib/server/recovery/recovery-config";

const db = drizzle(env.DB);

// Use inside the statement that reads or changes a child row. The caller
// must also constrain that row to the same profile ID.
export function ownedProfileExists(userId: string, profileId: string) {
  return exists(
    db
      .select({ id: profiles.id })
      .from(profiles)
      .where(and(eq(profiles.id, profileId), eq(profiles.ownerId, userId))),
  );
}

// Shared by dashboard and agent mutations. Recheck account state at write time.
export function writableProfile(userId: string, profileId: string) {
  return and(
    eq(profiles.id, profileId),
    eq(profiles.ownerId, userId),
    eq(profiles.status, "active"),
    notExists(
      db
        .select({ id: accountDeletions.userId })
        .from(accountDeletions)
        .where(eq(accountDeletions.userId, userId)),
    ),
    recoveryConfigured()
      ? exists(
          db
            .select({ id: recoveryEmails.userId })
            .from(recoveryEmails)
            .where(eq(recoveryEmails.userId, userId)),
        )
      : undefined,
  );
}

export function writableProfileExists(
  userId: string,
  profileId: string,
  ...rules: (SQL | undefined)[]
) {
  return exists(
    db
      .select({ id: profiles.id })
      .from(profiles)
      .where(and(writableProfile(userId, profileId), ...rules)),
  );
}
