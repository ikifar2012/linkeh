import { expect, mock, test } from "bun:test";

let signedIn = true;
let revoked = 0;
mock.module("next/headers", () => ({ headers: async () => new Headers() }));
mock.module("@/lib/server/account/queries", () => ({ isAccountDeleting: async () => false }));
mock.module("@/lib/server/auth", () => ({
  auth: {
    api: {
      getSession: async () => (signedIn ? { user: { id: "user" } } : null),
      listApiKeys: async () => ({ apiKeys: [] }),
      createApiKey: async () => ({ id: "created", key: "lnk_Secret" }),
      deleteApiKey: async () => {
        revoked++;
      },
      verifyApiKey: async ({ body }: { body: { key: string } }) => ({
        valid: body.key === "lnk_Secret",
        key: { referenceId: "user" },
      }),
      getOAuthConsents: async () => [],
    },
  },
}));
const { createApiToken, authenticateAgent } = (await import(
  "../../lib/server/agents/tokens.ts" + "?real"
)) as typeof import("@/lib/server/agents/tokens");
mock.module("@/lib/server/agents/tokens", () => ({
  createApiToken,
  listApiTokens: async () => [],
  revokeApiToken: async () => {
    revoked++;
  },
}));
const { revokeAgentToken, revokeAgentConnection, loadConnections } =
  await import("@/app/dashboard/settings/agent-actions");

test("returns the created ID with the one-time credential", async () => {
  expect(await createApiToken(new Headers(), "Agent")).toEqual({
    ok: true,
    id: "created",
    token: "lnk_Secret",
  });
});

test("accepts equivalent Bearer casing without changing credential casing", async () => {
  for (const scheme of ["Bearer", "bearer", "BEARER"]) {
    expect(
      await authenticateAgent(
        new Request("https://app.example", { headers: { Authorization: `${scheme} lnk_Secret` } }),
      ),
    ).toEqual({ ok: true, userId: "user" });
  }
  expect(
    await authenticateAgent(
      new Request("https://app.example", { headers: { Authorization: "bearer LNK_Secret" } }),
    ),
  ).toEqual({ ok: false, reason: "invalid" });
});

test("expired sessions cannot report successful revocation or empty connections", async () => {
  signedIn = false;
  try {
    await expect(revokeAgentToken("created")).rejects.toThrow("Sign in again");
    await expect(revokeAgentConnection("consent")).rejects.toThrow("Sign in again");
    await expect(loadConnections()).rejects.toThrow("Sign in again");
    expect(revoked).toBe(0);
  } finally {
    signedIn = true;
  }
});
