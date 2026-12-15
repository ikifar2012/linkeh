import {
  SIGNUP_COOKIE,
  registrationDetails,
  completeSignup,
  passkeyLabel,
  signupCookieOptions,
} from "./account/signup";
import { isAccountDeleting } from "@/lib/server/account/queries";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import {
  RECOVERY_CONTEXT,
  RECOVERY_COOKIE,
  recoveryConfigured,
} from "@/lib/server/recovery/recovery-config";
import { recoveryTokenUser, consumeRecoveryToken } from "@/lib/server/recovery/recovery-tokens";
import { passkey } from "@better-auth/passkey";
import { apiKey } from "@better-auth/api-key";
import { mcp } from "@better-auth/mcp";
import { jwt } from "better-auth/plugins";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { drizzle } from "drizzle-orm/d1";
import { env } from "cloudflare:workers";
import * as schema from "@/db/schema";

export const MCP_SCOPE = "linkeh:manage";
const runtimeEnv = env as unknown as CloudflareEnv;
export const MCP_RESOURCE = `${runtimeEnv.APP_URL.replace(/\/$/, "")}/api/mcp`;
export const AUTH_ISSUER = `${runtimeEnv.APP_URL.replace(/\/$/, "")}/api/auth`;
const db = drizzle(runtimeEnv.DB, { schema });
export const auth = betterAuth({
  appName: "Linkeh",
  // Keep Better Auth on the dashboard origin. The public apex redirects auth
  // routes to app.linkeh.ca, while creator-controlled subdomains stay excluded.
  baseURL: runtimeEnv.APP_URL,
  secret: runtimeEnv.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, {
    provider: "sqlite",
    schema: {
      user: schema.users,
      session: schema.sessions,
      account: schema.accounts,
      verification: schema.verifications,
      rateLimit: schema.rateLimits,
      passkey: schema.passkeys,
      apikey: schema.apikeys,
      jwks: schema.jwks,
      oauthClient: schema.oauthClients,
      oauthResource: schema.oauthResources,
      oauthClientResource: schema.oauthClientResources,
      oauthRefreshToken: schema.oauthRefreshTokens,
      oauthAccessToken: schema.oauthAccessTokens,
      oauthConsent: schema.oauthConsents,
      oauthClientAssertion: schema.oauthClientAssertions,
    },
  }),
  // The built-in endpoint permits deleting the final passkey. The studio uses
  // an atomic, ownership-checked action that keeps one sign-in method.
  // The JWT plugin's /token route would mint session JWTs with the same signing key as OAuth access tokens.
  disabledPaths: ["/passkey/delete-passkey", "/token"],
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/passkey/generate-register-options") return;
      if (typeof ctx.query?.context === "string" && ctx.query.context.startsWith("linkeh-signup:"))
        return;
      if (!passkeyLabel.safeParse(ctx.query?.name).success)
        throw new APIError("BAD_REQUEST", { message: "Name your passkey first." });
    }),
  },
  databaseHooks: {
    verification: {
      create: {
        before: async (verification, context) => {
          let value: unknown;
          try {
            value = JSON.parse(verification.value);
          } catch {
            return;
          }
          if (
            !value ||
            typeof value !== "object" ||
            !("type" in value) ||
            value.type !== "authorization_code"
          )
            return;
          if (
            !context ||
            !("userId" in value) ||
            typeof value.userId !== "string" ||
            !("query" in value) ||
            !value.query ||
            typeof value.query !== "object" ||
            !("client_id" in value.query) ||
            typeof value.query.client_id !== "string"
          )
            return false;
          const consent = await context.context.adapter.findOne<{ id: string }>({
            model: "oauthConsent",
            where: [
              { field: "userId", value: value.userId },
              { field: "clientId", value: value.query.client_id },
            ],
          });
          if (!consent) return false;
          // The provider carries referenceId from authorization codes into refresh tokens.
          return {
            data: { ...verification, value: JSON.stringify({ ...value, referenceId: consent.id }) },
          };
        },
      },
    },
  },
  rateLimit: {
    storage: "database",
    window: 10,
    max: 100,
    customRules: {
      "/sign-in/passkey": { window: 10, max: 5 },
      "/passkey/*": { window: 60, max: 10 },
    },
  },
  plugins: [
    jwt({ disableSettingJwtHeader: true }),
    // Claude, ChatGPT and other MCP clients register themselves dynamically and
    // sign in through /login; their tokens are bound to the MCP resource URL.
    mcp({
      loginPage: "/login",
      consentPage: "/account/consent",
      resource: MCP_RESOURCE,
      accessTokenExpiresIn: 900,
      scopes: ["openid", "offline_access", MCP_SCOPE],
      allowDynamicClientRegistration: true,
      allowUnauthenticatedClientRegistration: true,
      clientRegistrationDefaultApplicationType: "infer",
      clientRegistrationDefaultScopes: ["openid", "offline_access", MCP_SCOPE],
      extensions: [
        {
          claims: {
            accessToken: async ({ ctx, user, client, referenceId }) => {
              if (!user) return {};
              const consent = await ctx.context.adapter.findOne<{ id: string }>({
                model: "oauthConsent",
                where: [
                  { field: "id", value: referenceId ?? "" },
                  { field: "userId", value: user.id },
                  { field: "clientId", value: client.clientId },
                ],
              });
              if (!consent)
                throw new APIError("BAD_REQUEST", {
                  error: "invalid_grant",
                  error_description: "Authorization has been revoked.",
                });
              return { linkeh_consent_id: consent.id };
            },
          },
        },
      ],
    }),
    apiKey({
      defaultPrefix: "lnk_",
      keyExpiration: { minExpiresIn: 1 / 24 },
      permissions: { defaultPermissions: { linkeh: ["read"] } },
      requireName: true,
      maximumNameLength: 60,
      rateLimit: { enabled: true, timeWindow: 60_000, maxRequests: 60 },
    }),
    passkey({
      rpName: "Linkeh",
      rpID: new URL(runtimeEnv.APP_URL).hostname,
      origin: runtimeEnv.APP_URL,
      authenticatorSelection: { residentKey: "required", userVerification: "required" },
      registration: {
        requireSession: false,
        resolveUser: async ({ ctx, context }) => {
          if (context === RECOVERY_CONTEXT) {
            const token = ctx.getCookie(RECOVERY_COOKIE);
            const recovery = await recoveryTokenUser(token);
            if (!recovery)
              throw new APIError("UNAUTHORIZED", { message: "Recovery link expired or invalid." });
            return { id: recovery.userId, name: "Linkeh creator" };
          }
          if (!context?.startsWith("linkeh-signup:") || !recoveryConfigured())
            throw new APIError("BAD_REQUEST", { message: "Verify your signup email first." });
          const signup = await registrationDetails(ctx.getCookie(SIGNUP_COOKIE));
          if (!signup || context !== `linkeh-signup:${signup.id}` || ctx.query?.name)
            throw new APIError("UNAUTHORIZED", { message: "Verify your signup email again." });
          return {
            id: signup.id,
            name: signup.email,
            displayName: `${signup.firstName} ${signup.lastName} · ${signup.passkeyName}`,
          };
        },
        afterVerification: async ({ ctx, user, context }) => {
          const deleting = await isAccountDeleting(user.id);
          if (deleting)
            throw new APIError("FORBIDDEN", { message: "Account deletion is in progress." });
          if (context === RECOVERY_CONTEXT) {
            if (!passkeyLabel.safeParse(ctx.body?.name).success)
              throw new APIError("BAD_REQUEST", { message: "Name your recovery passkey." });
            const consumed = await consumeRecoveryToken(ctx.getCookie(RECOVERY_COOKIE), user.id);
            if (!consumed)
              throw new APIError("UNAUTHORIZED", {
                message: "Recovery link expired or already used.",
              });
            return { userId: user.id };
          }
          if (context === `linkeh-signup:${user.id}`) {
            const ticket = ctx.getCookie(SIGNUP_COOKIE);
            if (
              !ticket ||
              ctx.context.session?.user ||
              ctx.body?.name ||
              !ctx.body?.createSession ||
              !recoveryConfigured()
            )
              throw new APIError("UNAUTHORIZED", { message: "Restart signup." });
            const result = await completeSignup(ticket, user.id);
            if (!result)
              throw new APIError("UNAUTHORIZED", {
                message: "Signup expired. Verify your email again.",
              });
            ctx.setCookie(SIGNUP_COOKIE, "", { ...signupCookieOptions, maxAge: 0 });
            return result;
          }
          if (
            context ||
            ctx.context.session?.user?.id !== user.id ||
            !passkeyLabel.safeParse(ctx.body?.name).success
          )
            throw new APIError("BAD_REQUEST", { message: "Sign in and name your new passkey." });
        },
      },
    }),
  ],
  // Keep CSRF/CORS origins aligned with this deployment. In particular, do
  // not trust localhost in production where a local service could originate
  // authenticated requests from a signed-in browser.
  trustedOrigins: [runtimeEnv.APP_URL],
  advanced: {
    useSecureCookies: runtimeEnv.APP_URL.startsWith("https://"),
    ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
  },
});
