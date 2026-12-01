import { expect, mock, test } from "bun:test";

mock.module("cloudflare:workers", () => ({
  env: { DB: {}, APP_URL: "https://app.example", BETTER_AUTH_SECRET: "test" },
}));
mock.module("better-auth", () => ({ betterAuth: (options: unknown) => ({ options }) }));
mock.module("better-auth/plugins", () => ({ jwt: () => ({}) }));
mock.module("better-auth/adapters/drizzle", () => ({ drizzleAdapter: () => ({}) }));
mock.module("drizzle-orm/d1", () => ({ drizzle: () => ({}) }));
mock.module("@better-auth/passkey", () => ({ passkey: () => ({}) }));
mock.module("@better-auth/api-key", () => ({ apiKey: () => ({}) }));
mock.module("@better-auth/mcp", () => ({
  mcp: (options: unknown) => options,
  requireMcpAuth:
    (_auth: unknown, handler: (request: Request, claims: unknown) => Promise<Response>) =>
    (request: Request) =>
      handler(request, {}),
}));
mock.module("@/lib/server/account/queries", () => ({ isAccountDeleting: async () => false }));
mock.module("@/lib/server/recovery/recovery-tokens", () => ({
  recoveryTokenUser: async () => null,
  consumeRecoveryToken: async () => null,
}));

const config = (await import(
  "../lib/server/auth.ts" + "?real"
)) as typeof import("@/lib/server/auth");
const options = (
  config.auth as unknown as {
    options: {
      databaseHooks: {
        verification: {
          create: {
            before: (verification: { value: string }, context: unknown) => Promise<unknown>;
          };
        };
      };
      plugins: {
        consentPage?: string;
        extensions?: { claims: { accessToken: (input: unknown) => Promise<unknown> } }[];
      }[];
    };
  }
).options;

test("OAuth tokens are bound to their specific current consent", async () => {
  const provider = options.plugins.find((plugin) => plugin.consentPage);
  expect(provider?.consentPage).toBe("/account/consent");
  const issueClaims = provider!.extensions![0].claims.accessToken;
  const findOne = mock(async () => ({ id: "consent-1" }));
  const input = {
    ctx: { context: { adapter: { findOne } } },
    user: { id: "user-1" },
    client: { clientId: "client-1" },
    referenceId: "consent-1",
  };
  expect(await issueClaims(input)).toEqual({ linkeh_consent_id: "consent-1" });
  expect(findOne).toHaveBeenCalledWith({
    model: "oauthConsent",
    where: [
      { field: "id", value: "consent-1" },
      { field: "userId", value: "user-1" },
      { field: "clientId", value: "client-1" },
    ],
  });
  expect(await issueClaims({ ...input, user: null })).toEqual({});
});

test("authorization codes and refresh tokens retain their original consent", async () => {
  const before = options.databaseHooks.verification.create.before;
  const findOne = mock(async () => ({ id: "original-consent" }));
  const context = { context: { adapter: { findOne } } };
  const value = { type: "authorization_code", userId: "user-1", query: { client_id: "client-1" } };
  const result = (await before({ value: JSON.stringify(value) }, context)) as {
    data: { value: string };
  };
  expect(JSON.parse(result.data.value)).toEqual({ ...value, referenceId: "original-consent" });
  expect(await before({ value: "not-json" }, context)).toBeUndefined();
  expect(await before({ value: JSON.stringify(value) }, null)).toBe(false);

  const issueClaims = options.plugins.find((plugin) => plugin.consentPage)!.extensions![0].claims
    .accessToken;
  const noGrant = {
    ctx: { context: { adapter: { findOne: async () => null } } },
    user: { id: "user-1" },
    client: { clientId: "client-1" },
    referenceId: "original-consent",
  };
  await expect(issueClaims(noGrant)).rejects.toThrow();
});
