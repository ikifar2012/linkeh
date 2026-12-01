# Linkeh

Linkeh is a creator-first profile platform built with Vinext, React, TypeScript, Tailwind CSS v4, Cloudflare Workers, D1, R2, Drizzle, and Better Auth. The shadcn/ui component configuration explicitly selects Base UI primitives. Profile content is stored as a validated, versioned JSON document; draft and published snapshots are kept separately.

One account can manage multiple pages. In the dashboard, choose **Create another page** and give it a unique username, then use the page selector to switch between pages. Each page has its own draft, published content, domains, and analytics.

There is no plan-based block count limit. Each profile document is limited to 900,000 UTF-8 bytes to keep the draft and published snapshots within D1's row size limit.

In the profile editor, creators can adjust the position and zoom of their hero image and upload a separately cropped browser icon. Without a custom icon, the profile image remains the favicon. Changes appear publicly after publishing.

## Profile JSON format

The editor can export and import version 1 profile documents. Near **Import backup**, open **Create a profile with Claude Code or Codex** to copy a prompt with the schema and example for a coding agent. This example includes every supported block type:

```json
{
  "schemaVersion": 1,
  "profile": {
    "displayName": "Alex Chen",
    "bio": "Designer and photographer",
    "avatar": "https://example.com/avatar.jpg",
    "avatarPosition": { "x": 50, "y": 20 },
    "avatarZoom": 1,
    "favicon": "https://example.com/favicon.png"
  },
  "theme": {
    "background": "#FFFFFF",
    "foreground": "#111111",
    "accent": "#2563EB",
    "font": "system",
    "buttonStyle": "rounded"
  },
  "blocks": [
    {
      "id": "socials_1",
      "type": "socials",
      "enabled": true,
      "style": {},
      "data": {
        "items": [
          { "platform": "instagram", "url": "https://instagram.com/example", "label": "Photos" }
        ]
      }
    },
    {
      "id": "heading_1",
      "type": "heading",
      "enabled": true,
      "style": {},
      "data": { "text": "My work", "level": 2 }
    },
    {
      "id": "link_1",
      "type": "link",
      "enabled": true,
      "style": { "radius": "large", "alignment": "center" },
      "data": {
        "title": "Portfolio",
        "url": "https://example.com",
        "description": "Selected projects"
      }
    },
    {
      "id": "text_1",
      "type": "text",
      "enabled": true,
      "style": {},
      "data": { "text": "Thanks for visiting." }
    },
    {
      "id": "image_1",
      "type": "image",
      "enabled": true,
      "style": {},
      "data": {
        "src": "https://example.com/photo.jpg",
        "alt": "A mountain landscape",
        "caption": "Recent work",
        "href": "https://example.com/photos"
      }
    }
  ]
}
```

Block IDs must be unique. External image addresses must use HTTPS; uploaded Linkeh media paths are also supported. Links use HTTP or HTTPS and are upgraded to HTTPS. The optional `avatarPosition` coordinates range from 0 to 100, and `avatarZoom` ranges from 1 to 3. Omit `favicon` or set it to `null` to use the avatar. The authoritative validation rules are in [`lib/profile/schema.ts`](lib/profile/schema.ts).

## Requirements

- Bun 1.4 or newer
- Node.js 22.23 or newer (or 24.22+) for Cloudflare's typed-config deployment CLI
- A Cloudflare account for remote D1/R2 and deployment

Install and run locally:

```sh
bun install
bun run dev
```

For local development, copy `.dev.vars.example` to `.dev.vars`, configure Better Auth, and run `bun run db:migrate:local`. D1 and R2 use local simulations; you do not need to create Cloudflare resources for local development. The local D1 binding uses a stable UUID shared with the Cloudflare CLI. Once published, a local profile is available at `http://<username>.localhost:5173/` (or `http://localhost:5173/<username>`). Authentication and the dashboard use `http://localhost:5173`; requests for those routes on a local creator subdomain or `127.0.0.1` redirect to that origin so passkeys and sessions work consistently.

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
```

Users create an account with a WebAuthn passkey. Passkey-only accounts use an internal, non-deliverable address because Better Auth requires an email field. Passkeys require a supported browser and a secure origin (localhost is allowed for local development). Better Auth rate limits are persisted in D1 and identify clients through Cloudflare's `CF-Connecting-IP` header.

`bun run deploy` finds the D1 database named `linkeh` (or creates it), applies pending migrations, then builds and deploys with its ID. Set `CLOUDFLARE_D1_DATABASE_ID` to select a particular existing database instead. The Cloudflare credentials used for deployment need D1 read, create, and migration permissions as well as Worker deployment permissions. `cloudflare.config.ts` selects local bindings in development and uses Linkeh’s production domains for hostname routing and passkeys. `MEDIA_BASE_URL` can be set to `https://media.linkeh.ca` after configuring that host.

To apply D1 migrations separately:

```sh
node node_modules/cf/bin/cf auth login
CLOUDFLARE_D1_DATABASE_ID=your-database-uuid bun run db:migrate:remote
```

For the first deployment, create an ignored `.prod.secrets` containing the Worker secret entries from `.dev.vars.example`, and set a long random `BETTER_AUTH_SECRET`. Include `ADMIN_USER_IDS` and the Stripe Price IDs as Worker secrets if you use those features; although they are not passwords, this keeps them as runtime values across deployments. Set the remaining non-secret values as build variables. Authenticate with `node node_modules/cf/bin/cf auth login`, then build and deploy:

```sh
bun run deploy --secrets-file .prod.secrets
```

To validate without provisioning, migrating, or uploading, run `bun run build` followed by `node node_modules/cf/bin/cf deploy --prebuilt --mode production --dry-run`. The Node invocation is required by the `cf` TypeScript configuration loader; Bun remains the package manager and script runner. Configure DNS and Worker routes for `linkeh.ca`, `www.linkeh.ca`, `app.linkeh.ca`, `media.linkeh.ca`, and `*.linkeh.ca` in Cloudflare. The Worker has `workersDev: false`, so it needs those routes before serving traffic. Creator subdomains require wildcard DNS and a Worker route. Custom domains use Cloudflare for SaaS; see the setup below.

### GitHub auto-deploy with Workers Builds

1. Create or deploy the `linkeh` Worker and the D1 and R2 resources above, and set `BETTER_AUTH_SECRET` as a **runtime secret** under the Worker's Settings > Variables and Secrets. Keep the same Better Auth secret for future deployments; rotating it signs users out and can invalidate existing credentials or links. The first deployment can instead supply `.prod.secrets` as shown above.
2. In the Worker dashboard, open **Settings > Builds > Connect**, connect the GitHub repository, select the production branch, and use the repository root.
3. Add `ADMIN_USER_IDS`, `STRIPE_MONTHLY_PRICE_ID`, and `STRIPE_YEARLY_PRICE_ID` as Worker secrets under **Settings > Variables and Secrets** when those features are configured. If they were previously plaintext variables, change them to secrets before deploying this version. Under build variables, set `SKIP_DEPENDENCY_INSTALL=1` and optionally `CLOUDFLARE_D1_DATABASE_ID` for an existing database. Optionally set `MEDIA_BASE_URL=https://media.linkeh.ca` once its route exists. Build variables are distinct from runtime secrets. `package.json` pins Bun; use Node.js 22.23+ or 24.22+ in the build image.
4. Set the **build command** to `bun install --frozen-lockfile` and the **deploy command** to `bun run deploy`. The deploy script applies migrations before building and deploying against the resolved database.
5. Disable branch previews in Workers Builds. Preview deployments are rejected by the config until separate preview D1, R2, auth origins, and secrets are set up; never point preview traffic at production data. Verify DNS and routes separately, then push to the production branch to trigger a deployment.

### Production deploy alerts with Hark

The deploy script ensures the Cloudflare queues `linkeh-build-events` and `linkeh-build-events-dlq` exist before deploying. The Worker consumes Cloudflare Workers Builds events from `linkeh-build-events` and sends successful, failed, or canceled production build notifications to a Hark webhook. It also queues a signup alert after a new account verifies its first recovery email. Signup alerts include the account name and a link to its admin record, but not the recovery email address. Failed deliveries retry five times, then go to `linkeh-build-events-dlq`.

1. Create a Hark webhook service and store its webhook URL as the `HARK_WEBHOOK_URL` runtime secret for the `linkeh` Worker. Treat the URL as a credential; do not commit it or put it in build variables.
2. Deploy the Worker so the script creates both queues and installs the consumer binding.
3. Subscribe the queue to the `workersBuilds.worker` source for `build.succeeded,build.failed,build.canceled`, with the Worker name set to `linkeh`. You can do this from the Queue's **Subscriptions** tab in the Cloudflare dashboard, or run:

   ```sh
   node node_modules/wrangler/bin/wrangler.js queues subscription create linkeh-build-events \
     --source workersBuilds.worker \
     --events build.succeeded,build.failed,build.canceled \
     --worker-name linkeh \
     --name linkeh-production-builds
   ```

Events have an idempotency key based on the build ID and outcome, so queue retries do not create duplicate Hark notifications. Cloudflare's event payload includes the commit hash, message, author, and branch when available.

Review migration compatibility with the currently deployed Worker and any rollback before deploying schema changes. `bun run dev` uses local bindings.

## Optional integrations

- Passkeys require the `passkey` table migration (`bun run db:migrate:local` or `bun run db:migrate:remote`). Set `APP_URL` to the app origin; Better Auth uses this origin as the WebAuthn relying-party origin and ID.
- R2 image uploads require the `MEDIA` binding. Set `MEDIA_BASE_URL` to a public `https://media.linkeh.ca` origin to serve assets there; otherwise assets use the app's `/api/media/` route. Uploads are signature-checked, capped at 5 MB, and limited to six uploads per account per five-minute window. The request body is size-capped before multipart parsing. Server-side resizing/recompression is not implemented.
- Analytics keep a rolling 90-day event window. Creators can select preset or custom UTC dates within that window, compare equal-length periods when retained data allows, export CSV, and generate a PDF report for brands. The public endpoint records at most 300 profile events per minute; it does not save visitor IP addresses or fingerprints. Referral reports store the referring hostname only, never its path or query string. Browsers may omit referrers, which are grouped as direct, private, or unavailable. New social clicks can be broken down by link using an identifier derived from the creator’s destination, not the visitor; older events remain grouped. Apply the analytics migration before deploying this version. Short-link redirect counts are separate and may include link previews. PDF reports use self-hosted fonts and warn if any characters cannot be displayed.

## Scripts

- `bun run dev` — local Vinext dev server
- `bun run build` — production Worker bundle
- `bun run typecheck` — strict TypeScript check
- `bun run lint` — ESLint
- `bun run format` / `bun run format:check` — format or verify formatting with Prettier
- `bun run db:generate` — generate Drizzle SQL migrations
- `bun run db:migrate:local` / `bun run db:migrate:remote` — apply migrations
- `bun run deploy` — build and deploy the Vinext Worker and its self-contained response cache
- `bun run deploy:prebuilt` — alias for the migration-aware deploy command; it rebuilds with the resolved D1 ID

`bun.lock` is the package lockfile. Vinext's Cloudflare integration is beta; review Cloudflare's compatibility guidance before production use.

### Custom domains

For the complete submission and launch checklist, see [the custom-domain launch guide](docs/custom-domain-launch-guide.md).

Configure Cloudflare for SaaS on the Linkeh zone, including a working fallback origin and a route that sends custom-hostname traffic to this Worker. Set the build variable `CLOUDFLARE_CNAME_TARGET` (the SaaS routing hostname), and set the Worker secrets `CLOUDFLARE_ZONE_ID` and `CLOUDFLARE_API_TOKEN` to a zone-scoped token with Custom Hostnames and SSL permissions. DNS at the customer remains under their control. Cloudflare for SaaS in this SDK supports subdomains; use a subdomain such as `links.example.com`, rather than assuming apex routing works.

When a creator adds a domain, Linkeh provisions a pending Cloudflare hostname immediately and shows all DNS records together, including the Linkeh ownership TXT, Cloudflare ownership and certificate validation records, and routing CNAME. The same complete record set is included in the downloadable zone file before verification. Linkeh verifies its TXT challenge before activating the hostname; it only serves the custom hostname after Cloudflare reports both the hostname and certificate active. `hasDomainAccess` in `lib/server/domains.ts` is the central entitlement boundary for future billing; removal remains available if access is revoked.

Optional Domain Connect currently automates the ownership TXT step for eligible Cloudflare DNS zones; routing and certificate records still need manual setup. To enable it, submit `docs/linkeh.ca.customdomain.json` to the Domain Connect templates repository and have Cloudflare onboard it, generate an RSA signing key, publish its public key under `domainconnect.linkeh.ca` according to the Domain Connect specification, set build variable `DOMAIN_CONNECT_KEY_HOST` (for example `_dcpubkeyv1`), and set Worker secret `DOMAIN_CONNECT_PRIVATE_KEY` to the PEM private key. The template check must succeed before users can be redirected. Follow the [Domain SDK Domain Connect guide](https://www.domain-sdk.dev/blog/domain-connect) for key publication and Cloudflare onboarding. Without that setup the manual path works normally. Root domains are not supported by this automatic flow.

### Passkey recovery email

Passkeys remain the sign-in method. Creators must verify a recovery email during account setup; existing creators are prompted when email delivery is configured. If they lose their passkeys, an email link permits a single replacement passkey registration; the link itself does not create a session. Recovery links and verification codes expire after 15 minutes. Verification codes are limited to five attempts and recovery requests are rate-limited. Linkeh stores keyed hashes of recovery secrets, not the secrets themselves.

For Nightmail, verify the sending domain in your Nightmail workspace, create a send-only API key, and set `NIGHTMAIL_API_KEY` as a runtime secret. Set `NIGHTMAIL_FROM` to a verified sender address as a production build variable (or in local development configuration). Apply D1 migrations before enabling the feature. Without both settings, existing creators can still sign in and manage their accounts, but account creation is unavailable until recovery email is configured. Nightmail accepting a request means the message is queued, not that it has been delivered.

### Privacy and account deletion

The privacy notice uses Matheson Steplock and privacy@mathesonsteplock.ca by default. The production build variables `PRIVACY_OPERATOR_NAME` and `PRIVACY_CONTACT_EMAIL` can override them. Review [the production privacy notes](docs/privacy-production.md) and the notice against the deployed service before launch.

Account settings provide a JSON data export, per-page analytics controls, and passkey-confirmed account deletion. The export references uploaded images rather than packaging image files and summarizes profile analytics by day. Users must disconnect their custom domains before deleting the account. Deletion removes owned R2 images and then cascades the account’s D1 records; it pauses new image uploads while cleanup is in progress and can be retried if cleanup fails. Published images previously cached by browsers or third parties and data retained in provider logs or backups are outside the immediate deletion operation.

### Stripe billing

Billing uses two Stripe recurring Prices for short links, custom domains, and analytics across an account's pages. Create active CAD recurring Prices for CA$3.50 monthly and CA$30 yearly, and set `STRIPE_MONTHLY_PRICE_ID` and `STRIPE_YEARLY_PRICE_ID` to their IDs as Worker secrets, and configure `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` as Worker secrets (or in `.dev.vars` locally). Create a Stripe webhook endpoint at `https://app.linkeh.ca/api/stripe/webhook` subscribed to `checkout.session.completed`, `checkout.session.expired`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, and `customer.subscription.created`, `customer.subscription.updated`, and `customer.subscription.deleted`. Enable Stripe's customer portal and cancellation settings. Apply the D1 migrations before enabling billing. Test with Stripe test credentials and a forwarded webhook before using live credentials.

Signed Stripe webhook deliveries enqueue a Cloudflare Workflow before the endpoint acknowledges them. The workflow records Checkout outcomes and retries subscription reconciliation; configure monitoring for failed `linkeh-payment` Workflow instances and reconcile or replay failures before relying on billing in production. Duplicate webhook deliveries can start multiple instances, so the steps remain idempotent and reconcile current Stripe state. Checkout itself continues to use the database reservation and Stripe idempotency keys.

Access is granted for an active or trialing subscription containing either configured Price, an active administrator-granted trial, or a configured administrator account. Checkout returns do not grant access; Stripe must deliver a signed webhook. Custom domains and short links stop resolving when access ends and work again if access is restored; their settings are retained. Domains can still be removed and links paused without paid access. Analytics collection and privacy controls remain independent of subscription access. Existing users are not automatically grandfathered; arrange migration or a rollout policy before applying this paywall to production. Cancel subscriptions and close open Checkout sessions before account deletion.

Billing uses the verified recovery email, not the internal passkey placeholder. A durable checkout order reserves one checkout per account; interrupted requests retry with the same Stripe idempotency key. Customers may resume or close an open checkout before selecting another interval. Stripe customers are reused for the same account and, after account deletion, when the same email is verified again and the previous account no longer exists. Stripe retains the customer record under its own retention practices. Duplicate or ambiguous customer matches and unrecoverable checkout attempts fail closed and require operator reconciliation in Stripe; do not delete the order or create another checkout until the original Stripe session is resolved.

### Subscriber administration and free trials

Set `ADMIN_USER_IDS` in `.dev.vars` for local development, or as a Worker secret for production, to a comma-separated list of trusted Linkeh account IDs. The ID appears in the account's JSON export. Only those accounts can open `/dashboard/admin` or perform its actions. Keep the list restricted. Cloudflare publishes a new Worker version when a runtime secret changes; no application rebuild is needed. Administrators can search accounts, refresh subscription status, open linked Stripe customers, grant a 14-day free trial, and revoke a trial. Trials do not create Stripe subscriptions, collect a card, or convert to paid plans; access ends automatically. Grants and revocations are recorded in D1 and deleted when the recipient account is deleted. Configure and verify Stripe separately for payment support.

## AI agent access

Create a token in **Settings → AI agents**, then let any agent add links and short links for you.

- **MCP:** connect a client to `https://<app-origin>/api/mcp` (Streamable HTTP) with `Authorization: Bearer lnk_…`.
- **Chat apps (Claude, ChatGPT):** add the MCP URL as a custom connector. The server is an OAuth 2.1 provider (`@better-auth/mcp`) with dynamic client registration, PKCE, and a consent page at `/account/consent`; discovery lives at `/.well-known/oauth-protected-resource` and `/.well-known/oauth-authorization-server/api/auth`. ChatGPT limits custom MCP connectors to some plans. **Meta Muse** builds connectors in chat from the MCP URL and accepts a `lnk_` token as a bearer credential.
- OAuth connections established before consent-bound tokens were introduced must reconnect.
- **REST:** `POST /api/agent/<tool>` with a JSON body (`GET` for read-only tools); the spec is at `/api/agent/openapi.json`.
- **Tools:** `list_pages`, `list_links`, `add_link`, `remove_link`, `list_short_links`, `create_short_link`.

```sh
curl -X POST https://<app-origin>/api/agent/add_link \
  -H "Authorization: Bearer $LINKEH_TOKEN" -H "Content-Type: application/json" \
  -d '{"title":"My site","url":"https://example.com"}'
```

Links on already-published pages publish immediately; if publishing fails or its outcome is uncertain after saving, the result includes the mutation ID and `publicationError`, and the saved mutation should not be retried. Short links need a subscription or trial and an active custom domain.
