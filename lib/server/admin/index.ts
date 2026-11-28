import { env } from "cloudflare:workers";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { auth } from "@/lib/server/auth";

export function isAdmin(userId: string) {
  const ids =
    (env as unknown as CloudflareEnv).ADMIN_USER_IDS?.split(",")
      .map((id) => id.trim())
      .filter(Boolean) ?? [];
  return ids.includes(userId);
}
export async function requireAdmin() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || !isAdmin(session.user.id)) notFound();
  return session.user;
}
