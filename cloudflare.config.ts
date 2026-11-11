import { bindings, defineConfig, defineWorker } from "cf/config";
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
  const appUrl: string | undefined = process.env.APP_URL as string | undefined;
  const baseDomain: string | undefined = process.env.BASE_DOMAIN as string | undefined;
  if (
    production &&
    (!databaseId ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(databaseId))
  ) {
    throw new Error("Set CLOUDFLARE_D1_DATABASE_ID to the production D1 UUID before building.");
  }
  if (production && (appUrl !== "https://app.linkeh.ca" || baseDomain !== "linkeh.ca"))
    throw new Error("Set APP_URL=https://app.linkeh.ca and BASE_DOMAIN=linkeh.ca for production.");
  return {
    worker: defineWorker({
      ...responseStore,
      name: "linkeh",
      // Production traffic should enter through the configured Linkeh hosts,
      // not an additional workers.dev hostname with a different auth origin.
      workersDev: false,
      entrypoint: "vinext/server/fetch-handler",
      compatibilityDate: "2026-11-09",
      compatibilityFlags: ["nodejs_compat"],
      assets: {
        htmlHandling: "none",
        notFoundHandling: "none",
        runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
      },
      env: {
        ...responseStore.env,
        ASSETS: bindings.assets(),
        // Use the same local UUID as the Cloudflare CLI migration command.
        DB: bindings.d1({
          name: "linkeh",
          id: production ? databaseId : "00000000-0000-4000-8000-000000000001",
        }),
        MEDIA: bindings.r2({ name: "linkeh-media" }),
        APP_URL: bindings.text(production ? appUrl! : "http://localhost:5173"),
        BASE_DOMAIN: bindings.text(production ? baseDomain! : "localhost"),
        MEDIA_BASE_URL: bindings.text(process.env.MEDIA_BASE_URL ?? ""),
        BETTER_AUTH_SECRET: bindings.secret(),
        STRIPE_SECRET_KEY: bindings.secret(),
        STRIPE_WEBHOOK_SECRET: bindings.secret(),
        STRIPE_PRICE_ID: bindings.secret(),
      },
      exports: { ...responseStore.exports },
    }),
  };
});
