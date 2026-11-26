import { defineConfig } from "vite";
import vinext from "vinext";
import { cloudflare } from "@cloudflare/vite-plugin";
import { responseStoreAdapter } from "@vinext/cloudflare/cache/response-store-adapter";

export default defineConfig({
  plugins: [
    vinext({
      cache: responseStoreAdapter({ mode: "self-contained" }),
    }),
    cloudflare({
      // The Cloudflare CLI and Vite must share local D1 state.
      persistState: { path: "./.wrangler/state" },
      viteEnvironment: {
        name: "rsc",
        childEnvironments: ["ssr"],
      },
    }),
  ],
  optimizeDeps: { exclude: ["framer-motion", "lucide-react", "@base-ui/react"] },
  environments: {
    rsc: {
      optimizeDeps: {
        // Better Auth is loaded through server-only routes, so Vite's initial scan
        // otherwise discovers these packages one by one and repeatedly reloads.
        include: [
          "@better-auth/core",
          "@better-auth/core/context",
          "@better-auth/core/db",
          "@better-auth/core/env",
          "@better-auth/core/error",
          "@better-auth/core/oauth2",
          "@better-auth/core/utils/error-codes",
          "@better-auth/core/utils/id",
          "@better-auth/core/utils/json",
          "@better-auth/core/utils/db",
          "@better-auth/core/utils/url",
          "@better-auth/core/utils/deprecate",
          "@better-auth/core/utils/ip",
          "@better-auth/core/utils/is-api-error",
          "@better-auth/core/api",
          "@better-auth/core/instrumentation",
          "@better-auth/core/db/internal",
          "@better-auth/core/db/adapter",
          "@better-auth/core/social-providers",
          "@better-auth/core/utils/host",
          "@better-auth/telemetry",
          "@better-auth/utils",
          "@better-auth/utils/random",
          "@better-auth/utils/password",
          "@better-auth/utils/hash",
          "@better-auth/utils/base64",
          "@better-auth/utils/binary",
          "@better-auth/utils/hmac",
          "@better-auth/drizzle-adapter",
          "@better-auth/kysely-adapter",
          "@better-auth/memory-adapter",
          "@noble/ciphers/chacha.js",
          "@noble/ciphers/utils.js",
          "@noble/hashes/hkdf.js",
          "@noble/hashes/sha2.js",
          "@noble/hashes/utils.js",
          "better-call",
          "defu",
          "jose",
          "jose/errors",
          "kysely",
        ],
      },
    },
  },
});
