"use server";

import { headers } from "next/headers";
import { and, eq, exists, ne } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { drizzle } from "drizzle-orm/d1";
import { env } from "cloudflare:workers";
import { auth } from "@/lib/server/auth";
import { passkeys } from "@/db/schema";

export async function removePasskey(
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return { ok: false, error: "Sign in to manage your passkeys." };
  if (typeof id !== "string" || !id || id.length > 128)
    return { ok: false, error: "That passkey could not be found." };
  const db = drizzle((env as unknown as CloudflareEnv).DB);
  const otherPasskey = alias(passkeys, "other_passkey");
  const deleted = await db
    .delete(passkeys)
    .where(
      and(
        eq(passkeys.id, id),
        eq(passkeys.userId, session.user.id),
        exists(
          db
            .select({ id: otherPasskey.id })
            .from(otherPasskey)
            .where(and(eq(otherPasskey.userId, session.user.id), ne(otherPasskey.id, id))),
        ),
      ),
    )
    .returning({ id: passkeys.id });
  if (!deleted.length)
    return {
      ok: false,
      error: "Couldn’t remove this passkey. Keep at least one passkey and refresh the page.",
    };
  return { ok: true };
}
