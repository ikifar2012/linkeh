import { isAccountDeleting } from "@/lib/server/account/queries";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import {
  RECOVERY_CONTEXT,
  RECOVERY_COOKIE,
  recoveryConfigured,
} from "@/lib/server/recovery/recovery-config";
import { recoveryTokenUser, consumeRecoveryToken } from "@/lib/server/recovery/recovery-tokens";
import { passkey } from "@better-auth/passkey";
import { apiKey } from "@better-auth/api-key";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { drizzle } from "drizzle-orm/d1";
import { env } from "cloudflare:workers";
import * as schema from "@/db/schema";

const runtimeEnv = env as unknown as CloudflareEnv;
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
    },
  }),
  // The built-in endpoint permits deleting the final passkey. The studio uses
  // an atomic, ownership-checked action that keeps one sign-in method.
  disabledPaths: ["/passkey/delete-passkey"],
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
    apiKey({
      defaultPrefix: "lnk_",
      requireName: true,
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
          if (context)
            throw new APIError("BAD_REQUEST", { message: "Invalid registration context." });
          if (!recoveryConfigured())
            throw new APIError("SERVICE_UNAVAILABLE", {
              message:
                "Account creation is temporarily unavailable while recovery email is being configured.",
            });
          return { id: crypto.randomUUID(), name: "Linkeh creator" };
        },
        afterVerification: async ({ ctx, user, context }) => {
          const deleting = await isAccountDeleting(user.id);
          if (deleting)
            throw new APIError("FORBIDDEN", { message: "Account deletion is in progress." });
          if (context === RECOVERY_CONTEXT) {
            const consumed = await consumeRecoveryToken(ctx.getCookie(RECOVERY_COOKIE), user.id);
            if (!consumed)
              throw new APIError("UNAUTHORIZED", {
                message: "Recovery link expired or already used.",
              });
            return { userId: user.id };
          }
          const existing = await ctx.context.internalAdapter.findUserById(user.id);
          if (existing) return;
          if (ctx.context.session?.user?.id)
            throw new APIError("UNAUTHORIZED", { message: "This account is no longer available." });
          const created = await ctx.context.internalAdapter.createUser(
            {
              name: "Linkeh creator",
              email: `${crypto.randomUUID()}@passkey.invalid`,
              emailVerified: false,
            },
            { method: "passkey" },
          );
          return { userId: created.id };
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
