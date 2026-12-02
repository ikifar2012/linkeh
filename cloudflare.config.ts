import { bindings, defineConfig, exports as workerExports, triggers } from "cf/config";
import { createWorkersResponseStoreSelfContainedConfig } from "@vinext/cloudflare/cache/config";

const responseStore = await createWorkersResponseStoreSelfContainedConfig({
  worker: "linkeh",
  bucket: "linkeh-cache-bodies",
});
const LOCAL_DATABASE_ID = "00000000-0000-4000-8000-000000000001";
const D1_UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export default defineConfig(({ mode, isPreview }) => {
  if (isPreview)
    throw new Error(
      "Preview deployments are disabled until isolated preview resources are configured.",
    );
  if (mode && mode !== "development" && mode !== "production")
    throw new Error(`Unsupported Cloudflare mode: ${mode}`);
  const production = mode === "production";
  const databaseId = process.env.CLOUDFLARE_D1_DATABASE_ID;
  if (databaseId && !D1_UUID.test(databaseId)) {
    throw new Error("CLOUDFLARE_D1_DATABASE_ID must be a valid D1 UUID when set.");
  }
  return {
    worker: {
      ...responseStore,
      name: "linkeh",
      // Production traffic uses the configured Linkeh hosts.
      workersDev: false,
      previewUrls: false,
      entrypoint: "./worker.ts",
      compatibilityDate: "2026-11-11",
      compatibilityFlags: ["nodejs_compat"],
      triggers: [
        triggers.queue({
          name: "linkeh-build-events",
          deadLetterQueue: "linkeh-build-events-dlq",
          maxBatchSize: 10,
          maxRetries: 5,
          retryDelay: 60,
        }),
      ],
      assets: {
        htmlHandling: "none",
        notFoundHandling: "none",
        runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
      },
      env: {
        // The response-store helper supplies its own cache bindings.
        ...responseStore.env,
        ASSETS: bindings.assets(),
        // Match the local migration script; cf can provision production D1 when no ID is set.
        // Production's Dashboard binding is UUID-based. The deploy script
        // resolves this UUID and applies migrations before building.
        DB: bindings.d1(
          production
            ? { id: databaseId }
            : { name: "linkeh", id: LOCAL_DATABASE_ID },
        ),
        MEDIA: bindings.r2({ name: "linkeh-media" }),
        APP_URL: bindings.text(production ? "https://app.linkeh.ca" : "http://localhost:5173"),
        BASE_DOMAIN: bindings.text(production ? "linkeh.ca" : "localhost"),
        MEDIA_BASE_URL: bindings.text(process.env.MEDIA_BASE_URL ?? ""),
        BETTER_AUTH_SECRET: bindings.secret(),
        // Optional runtime secret in production: configure after creating an administrator account.
        // Local dev must declare it so cf exposes the value from .dev.vars.
        ...(production ? {} : { ADMIN_USER_IDS: bindings.secret() }),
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
        NIGHTMAIL_FROM: bindings.text(process.env.NIGHTMAIL_FROM ?? (production ? "noreply@linkeh.ca" : "")),
        PRIVACY_OPERATOR_NAME: bindings.text(
          process.env.PRIVACY_OPERATOR_NAME ?? "Matheson Steplock",
        ),
        PRIVACY_CONTACT_EMAIL: bindings.text(
          process.env.PRIVACY_CONTACT_EMAIL ?? "privacy@mathesonsteplock.ca",
        ),
        CLOUDFLARE_API_TOKEN: bindings.secret(),
        HARK_WEBHOOK_URL: bindings.secret(),
        HARK_SIGNUP_QUEUE: bindings.queue({ name: "linkeh-build-events" }),
        // Add DOMAIN_CONNECT_PRIVATE_KEY as a secret binding when Domain Connect is enabled.
        DOMAIN_CONNECT_KEY_HOST: bindings.text(process.env.DOMAIN_CONNECT_KEY_HOST ?? ""),
        CLOUDFLARE_ZONE_ID: bindings.secret(),
        CLOUDFLARE_CNAME_TARGET: bindings.text(process.env.CLOUDFLARE_CNAME_TARGET ?? (production ? "setup.linkeh.ca" : "")),
      },
      exports: {
        ...responseStore.exports,
        PaymentWorkflow: workerExports.workflow({ name: "linkeh-payment" }),
      },
    },
  };
});
