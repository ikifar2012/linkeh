import { auth } from "@/lib/server/auth";

/** Apps (Claude, ChatGPT, …) the user approved through OAuth. */
export async function listConnections(headers: Headers) {
  const consents = await auth.api.getOAuthConsents({ headers });
  return Promise.all(
    consents.map(async (consent) => {
      const client = await auth.api
        .getOAuthClientPublic({ query: { client_id: consent.clientId }, headers })
        .catch(() => null);
      return {
        id: consent.id,
        name: client?.client_name ?? "Unknown app",
        createdAt: new Date(consent.createdAt ?? Date.now()).getTime(),
      };
    }),
  );
}

/** Deleting a consent does not revoke issued tokens, so remove them too. */
export async function revokeConnection(headers: Headers, consentId: string) {
  const session = await auth.api.getSession({ headers });
  const consent = (await auth.api.getOAuthConsents({ headers })).find((c) => c.id === consentId);
  if (!session) throw new Error("Sign in again to disconnect the app.");
  if (!consent) return;
  const { adapter } = await auth.$context;
  const where = [
    { field: "userId", value: session.user.id },
    { field: "clientId", value: consent.clientId },
  ];
  await auth.api.deleteOAuthConsent({ headers, body: { id: consentId } });
  await adapter.deleteMany({ model: "oauthAccessToken", where });
  await adapter.deleteMany({ model: "oauthRefreshToken", where });
}
