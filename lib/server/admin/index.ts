import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { auth } from "@/lib/server/auth";
import { isAdmin } from "./access";

export { isAdmin } from "./access";
export async function requireAdmin() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || !isAdmin(session.user.id)) notFound();
  return session.user;
}
