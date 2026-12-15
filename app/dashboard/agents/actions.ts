"use server";

import { headers } from "next/headers";
import { auth } from "@/lib/server/auth";
import { listConnections, revokeConnection } from "@/lib/server/agents/connections";
import { createApiToken, listApiTokens, revokeApiToken } from "@/lib/server/agents/tokens";

async function signedInHeaders() {
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session) throw new Error("Sign in again to manage agent access.");
  return requestHeaders;
}

export async function loadAgentTokens() {
  const requestHeaders = await signedInHeaders();
  return listApiTokens(requestHeaders);
}

export async function createAgentToken(name: string, scope: string, lifetime: number) {
  const requestHeaders = await signedInHeaders();
  return createApiToken(requestHeaders, name, scope, lifetime);
}

export async function revokeAgentToken(tokenId: string) {
  const requestHeaders = await signedInHeaders();
  await revokeApiToken(requestHeaders, tokenId);
}

export async function loadConnections() {
  const requestHeaders = await signedInHeaders();
  return listConnections(requestHeaders);
}

export async function revokeAgentConnection(consentId: string) {
  const requestHeaders = await signedInHeaders();
  await revokeConnection(requestHeaders, consentId);
}
