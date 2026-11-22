"use server";

import { headers } from "next/headers";
import { auth } from "@/lib/server/auth";
import { fetchLinktreeImport } from "@/lib/server/linktree-import";

export async function readLinktreeProfile(input: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { ok: false as const, error: "Sign in to import your Linktree links." };
  return fetchLinktreeImport(input);
}
