"use server";

import { headers } from "next/headers";
import { auth } from "@/lib/server/auth";
import { listConnections, revokeConnection } from "@/lib/server/agents/connections";
import { createApiToken, listApiTokens, revokeApiToken } from "@/lib/server/agents/tokens";

async function signedInHeaders() {
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });
  return session ? requestHeaders : null;
}

export async function loadAgentTokens() {
  const requestHeaders = await signedInHeaders();
  return requestHeaders ? listApiTokens(requestHeaders) : [];
}

export async function createAgentToken(name: string) {
  const requestHeaders = await signedInHeaders();
  if (!requestHeaders) return { ok: false as const, error: "Sign in to create a token." };
  return createApiToken(requestHeaders, name);
}

export async function revokeAgentToken(tokenId: string) {
  const requestHeaders = await signedInHeaders();
  if (requestHeaders) await revokeApiToken(requestHeaders, tokenId);
}

export async function loadConnections() {
  const requestHeaders = await signedInHeaders();
  return requestHeaders ? listConnections(requestHeaders) : [];
}

export async function revokeAgentConnection(consentId: string) {
  const requestHeaders = await signedInHeaders();
  if (requestHeaders) await revokeConnection(requestHeaders, consentId);
}
