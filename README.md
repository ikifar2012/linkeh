# Linkeh

Linkeh is a creator-first profile platform built with Vinext, React, TypeScript, Tailwind CSS v4, Cloudflare Workers, D1, R2, Drizzle, and Better Auth. The shadcn/ui component configuration explicitly selects Base UI primitives. Profile content is stored as a validated, versioned JSON document; draft and published snapshots are kept separately.

There is no plan-based block count limit. Each profile document is limited to 900,000 UTF-8 bytes to keep the draft and published snapshots within D1's row size limit.

## Requirements

- Bun 1.4 or newer
- Node.js 22.23 or newer (or 24.22+) for Cloudflare's typed-config deployment CLI
- A Cloudflare account for remote D1/R2 and deployment

Install and run locally:

```sh
bun install
bun run dev
```

For local development, copy `.dev.vars.example` to `.dev.vars`, configure the Better Auth and Stripe values, and run `bun run db:migrate:local`. D1 and R2 use local simulations; you do not need to create Cloudflare resources for local development. The local D1 binding uses a stable UUID shared with the Cloudflare CLI. Once published, a local profile is available at `http://<username>.localhost:5173/` (or `http://localhost:5173/<username>`). Authentication and the dashboard use `http://localhost:5173`; requests for those routes on a local creator subdomain or `127.0.0.1` redirect to that origin so passkeys and sessions work consistently.

## Cloudflare setup

Create production D1 and R2 resources (or create them in the Cloudflare dashboard):

```sh
node node_modules/cf/bin/cf d1 create --name linkeh
node node_modules/cf/bin/cf r2 buckets create --name linkeh-media
node node_modules/cf/bin/cf r2 buckets create --name linkeh-cache-bodies
```

The production response cache uses Workers Response Store in self-contained mode on the Linkeh Worker. It adds one cache R2 bucket and a SQLite Durable Object binding without a second Worker deployment. Creator hostname requests are resolved on each request and render only the current published profile; saving a draft never changes the public page. Local Vite and the Cloudflare CLI share `.wrangler/state` and the same stable D1 UUID, so migrations apply to the database used by the app.

Authentication and the creator dashboard are canonical on `app.linkeh.ca`. Requests to the marketing apex for login, signup, or dashboard paths redirect there so Better Auth sessions stay on the app host. Keep `APP_URL=https://app.linkeh.ca` in production; do not share auth cookies with creator subdomains.

The dashboard uses an OLED dark palette.

Copy `.dev.vars.example` to `.dev.vars`, then set local secrets there (do not commit `.dev.vars`):

```dotenv
BETTER_AUTH_SECRET=replace-with-a-long-random-secret
STRIPE_SECRET_KEY=replace-with-your-stripe-secret-key
STRIPE_WEBHOOK_SECRET=replace-with-your-stripe-webhook-secret
STRIPE_PRICE_ID=replace-with-your-stripe-price-id
```

Users create an account with a WebAuthn passkey. Passkey-only accounts use an internal, non-deliverable address because Better Auth requires an email field. Passkeys require a supported browser and a secure origin (localhost is allowed for local development). Better Auth rate limits are persisted in D1 and identify clients through Cloudflare's `CF-Connecting-IP` header.

Set `CLOUDFLARE_D1_DATABASE_ID` (the D1 UUID), `APP_URL=https://app.linkeh.ca`, and `BASE_DOMAIN=linkeh.ca` as production build variables in the Cloudflare dashboard. `cloudflare.config.ts` selects local bindings in development and validates production values at build time. The domain values are currently restricted to Linkeh’s hosts because hostname routing and passkeys depend on them. `MEDIA_BASE_URL` can be set to `https://media.linkeh.ca` after configuring that host. Local and production migrations use Cloudflare's `cf` CLI and `cloudflare.config.ts`.

Apply D1 migrations before deploying code that depends on them. Migrations are not run automatically by Workers Builds:

```sh
node node_modules/cf/bin/cf auth login
CLOUDFLARE_D1_DATABASE_ID=your-database-uuid bun run db:migrate:remote
```

For the first deployment, create an ignored `.prod.secrets` from `.prod.secrets.example`, set a long random `BETTER_AUTH_SECRET` and the Stripe values. Authenticate with `node node_modules/cf/bin/cf auth login`, then build and deploy:

```sh
export CLOUDFLARE_D1_DATABASE_ID=your-database-uuid
export APP_URL=https://app.linkeh.ca BASE_DOMAIN=linkeh.ca
bun run build
bun run deploy:prebuilt --secrets-file .prod.secrets
```

`bun run deploy` builds and deploys in one command; it needs the production build variables in the environment. To validate without uploading, run `bun run deploy:prebuilt --dry-run` after building. The Node invocation is required by the `cf` TypeScript configuration loader; Bun remains the package manager and script runner. Configure DNS and Worker routes for `linkeh.ca`, `www.linkeh.ca`, `app.linkeh.ca`, `media.linkeh.ca`, and `*.linkeh.ca` in Cloudflare. The Worker has `workersDev: false`, so it needs those routes before serving traffic. Creator subdomains require wildcard DNS and a Worker route. Custom domains must be activated in D1 and Cloudflare for SaaS by an operator; automated onboarding is not implemented.

### GitHub auto-deploy with Workers Builds

1. Create or deploy the `linkeh` Worker and the D1 and R2 resources above, and set `BETTER_AUTH_SECRET`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and `STRIPE_PRICE_ID` as **runtime secrets** under the Worker's Settings > Variables and Secrets. Keep the same Better Auth secret for future deployments; rotating it signs users out and can invalidate existing credentials or links. The first deployment can instead supply `.prod.secrets` as shown above.
2. In the Worker dashboard, open **Settings > Builds > Connect**, connect the GitHub repository, select the production branch, and use the repository root.
3. Under build variables, set `CLOUDFLARE_D1_DATABASE_ID` to the production D1 UUID, `APP_URL=https://app.linkeh.ca`, `BASE_DOMAIN=linkeh.ca`, and `SKIP_DEPENDENCY_INSTALL=1`. Optionally set `MEDIA_BASE_URL=https://media.linkeh.ca` once its route exists. Build variables are distinct from runtime secrets. `package.json` pins Bun; use Node.js 22.23+ or 24.22+ in the build image.
4. Set the **build command** to `bun install --frozen-lockfile && bun run build` and the **deploy command** to `bun run deploy:prebuilt`. Workers Builds runs them in order. The deploy command uses `--prebuilt --mode production` to deploy the build from that run.
5. Disable branch previews in Workers Builds. Preview deployments are rejected by the config until separate preview D1, R2, auth origins, and secrets are set up; never point preview traffic at production data. Verify DNS and routes separately, then push to the production branch to trigger a deployment.

Before a deployment involving schema changes, apply and verify its D1 migration separately. Review backward compatibility with the currently deployed Worker and any rollback before migrating. `bun run build` is a production build and therefore needs the production build variables even for a dry run; `bun run dev` uses local bindings without it.

## Optional integrations

- Passkeys require the `passkey` table migration (`bun run db:migrate:local` or `bun run db:migrate:remote`). Set `APP_URL` to the app origin; Better Auth uses this origin as the WebAuthn relying-party origin and ID.
- R2 image uploads require the `MEDIA` binding. Set `MEDIA_BASE_URL` to a public `https://media.linkeh.ca` origin to serve assets there; otherwise assets use the app's `/api/media/` route. Uploads are signature-checked, capped at 5 MB, and limited to six uploads per account per five-minute window. The request body is size-capped before multipart parsing. Server-side resizing/recompression is not implemented.
- Stripe bindings are required. Configure `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and `STRIPE_PRICE_ID` as Worker runtime secrets in the Cloudflare dashboard; for local development, put them in `.dev.vars`. `STRIPE_PRICE_ID` is not sensitive, but is declared as a secret so it can be configured at runtime alongside the other Stripe values. Point Stripe events at `/api/billing/webhook`; subscription metadata must include `profileId`. Webhook deliveries are deduplicated, reconciled against Stripe's current subscription, and older events cannot overwrite newer state.
- Paid analytics keep a rolling 90-day event window. The public endpoint is rate-limited per profile; it does not save visitor IP addresses or fingerprints. Referral reports store the referring hostname only, never its path or query string. Browsers may omit referrers, which are grouped as direct, private, or unavailable.

## Scripts

- `bun run dev` — local Vinext dev server
- `bun run build` — production Worker bundle
- `bun run typecheck` — strict TypeScript check
- `bun run lint` — ESLint
- `bun run format` / `bun run format:check` — format or verify formatting with Prettier
- `bun run db:generate` — generate Drizzle SQL migrations
- `bun run db:migrate:local` / `bun run db:migrate:remote` — apply migrations
- `bun run deploy` — build and deploy the Vinext Worker and its self-contained response cache
- `bun run deploy:prebuilt` — deploy an existing production build (used by Workers Builds)

`bun.lock` is the package lockfile. No automated tests are included by design. Vinext's Cloudflare integration is beta; review Cloudflare's compatibility guidance before production use.
