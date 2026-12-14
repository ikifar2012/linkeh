import { cache } from "react";
import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { headers } from "next/headers";
import { z } from "zod";
import { users } from "@/db/schema";
import { auth } from "@/lib/server/auth";

const db = drizzle(env.DB);
const nameSchema = z.object({
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
});

export const accountName = cache(async function accountName(userId: string) {
  const [account] = await db
    .select({ firstName: users.firstName, lastName: users.lastName })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return account ?? null;
});

export async function saveAccountName(input: { firstName: string; lastName: string }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return { ok: false as const, error: "Sign in to update your name." };
  const parsed = nameSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false as const, error: "Enter a first and last name, each up to 80 characters." };
  const { firstName, lastName } = parsed.data;
  const updated = await db
    .update(users)
    .set({ firstName, lastName, name: `${firstName} ${lastName}`, updatedAt: new Date() })
    .where(eq(users.id, session.user.id))
    .returning({ id: users.id });
  return updated.length
    ? { ok: true as const }
    : { ok: false as const, error: "Account not found." };
}
