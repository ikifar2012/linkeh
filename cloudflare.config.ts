import { bindings, defineConfig, exports as workerExports } from "cf/config";
import { createWorkersResponseStoreSelfContainedConfig } from "@vinext/cloudflare/cache/config";

const responseStore = await createWorkersResponseStoreSelfContainedConfig({
  worker: "linkeh",
  bucket: "linkeh-cache-bodies",
});

export default defineConfig(({ mode, isPreview }) => {
  if (isPreview)
    throw new Error(
      "Preview deployments are disabled until isolated preview resources are configured.",
    );
  if (mode && mode !== "development" && mode !== "production")
    throw new Error(`Unsupported Cloudflare mode: ${mode}`);
  const production = mode === "production";
  const databaseId = process.env.CLOUDFLARE_D1_DATABASE_ID;
  if (production && !databaseId && process.env.CLOUDFLARE_D1_PROVISION !== "1") {
    throw new Error(
      "Set CLOUDFLARE_D1_DATABASE_ID to the existing production database UUID, or set CLOUDFLARE_D1_PROVISION=1 to explicitly provision a new database.",
    );
  }
  if (
    databaseId &&
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(databaseId)
  ) {
    throw new Error("CLOUDFLARE_D1_DATABASE_ID must be a valid D1 UUID when set.");
  }
  return {
    worker: {
      ...responseStore,
      name: "linkeh",
      // Production traffic should enter through the configured Linkeh hosts,
      // not an additional workers.dev hostname with a different auth origin.
      workersDev: false,
      entrypoint: "./worker.ts",
      compatibilityDate: "2026-11-09",
      compatibilityFlags: ["nodejs_compat"],
      assets: {
        htmlHandling: "none",
        notFoundHandling: "none",
        runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
      },
      env: {
        // The response-store helper supplies its own cache bindings.
        ...responseStore.env,
        ASSETS: bindings.assets(),
        // cf can provision production D1 when no ID is provided; keep local migrations stable.
        DB: bindings.d1({
          name: "linkeh",
          id: production ? databaseId : "00000000-0000-4000-8000-000000000001",
        }),
        MEDIA: bindings.r2({ name: "linkeh-media" }),
        APP_URL: bindings.text(production ? "https://app.linkeh.ca" : "http://localhost:5173"),
        BASE_DOMAIN: bindings.text(production ? "linkeh.ca" : "localhost"),
        MEDIA_BASE_URL: bindings.text(process.env.MEDIA_BASE_URL ?? ""),
        BETTER_AUTH_SECRET: bindings.secret(),
        ADMIN_USER_IDS: bindings.secret(),
        PAYMENT_WORKFLOW: bindings.workflow({
          name: "linkeh-payment",
          worker: "linkeh",
          exportName: "PaymentWorkflow",
        }),
        STRIPE_SECRET_KEY: bindings.secret(),
        STRIPE_WEBHOOK_SECRET: bindings.secret(),
        STRIPE_MONTHLY_PRICE_ID: bindings.secret(),
        STRIPE_YEARLY_PRICE_ID: bindings.secret(),
        NIGHTMAIL_API_KEY: bindings.secret(),
        NIGHTMAIL_FROM: bindings.text(process.env.NIGHTMAIL_FROM ?? ""),
        PRIVACY_OPERATOR_NAME: bindings.text(
          process.env.PRIVACY_OPERATOR_NAME ?? "Matheson Steplock",
        ),
        PRIVACY_CONTACT_EMAIL: bindings.text(
          process.env.PRIVACY_CONTACT_EMAIL ?? "privacy@mathesonsteplock.ca",
        ),
        CLOUDFLARE_API_TOKEN: bindings.secret(),
        DOMAIN_CONNECT_PRIVATE_KEY: bindings.secret(),
        DOMAIN_CONNECT_KEY_HOST: bindings.text(process.env.DOMAIN_CONNECT_KEY_HOST ?? ""),
        CLOUDFLARE_ZONE_ID: bindings.text(process.env.CLOUDFLARE_ZONE_ID ?? ""),
        CLOUDFLARE_CNAME_TARGET: bindings.text(process.env.CLOUDFLARE_CNAME_TARGET ?? ""),
      },
      exports: {
        ...responseStore.exports,
        PaymentWorkflow: workerExports.workflow({ name: "linkeh-payment" }),
      },
    },
  };
});
