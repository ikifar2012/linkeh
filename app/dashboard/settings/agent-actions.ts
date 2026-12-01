"use server";

import { headers } from "next/headers";
import { auth } from "@/lib/server/auth";
import { createApiToken, listApiTokens, revokeApiToken } from "@/lib/server/agents/tokens";

async function userId() {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user.id ?? null;
}

export async function loadAgentTokens() {
  const id = await userId();
  return id ? listApiTokens(id) : [];
}

export async function createAgentToken(name: string) {
  const id = await userId();
  if (!id) return { ok: false as const, error: "Sign in to create a token." };
  return createApiToken(id, name);
}

export async function revokeAgentToken(tokenId: string) {
  const id = await userId();
  if (id) await revokeApiToken(id, tokenId);
}
