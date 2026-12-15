# Linkeh

A link-in-bio platform for creators, live at [linkeh.ca](https://linkeh.ca). Each profile is a validated, versioned JSON document with separate draft and published snapshots.

Built with Vinext, React, TypeScript, Tailwind CSS v4, shadcn/ui (Base UI), Drizzle and Better Auth, running on Cloudflare Workers with D1 and R2.

## Features

- Passkey sign-in with email recovery
- Multiple pages per account, each with its own draft, published content, domains and analytics
- A free subdomain such as `matheson.linkeh.ca`, or your own domain such as `mstep.link` through Cloudflare for SaaS
- Short links
- Optional copy-to-unlock prompts for individual links. In a link’s Content tab, enable **Copy a post link to unlock** and enter a full X, Instagram or TikTok post address. Visitors open the post and paste its share link back on the page. The post ID must match and the link must contain a recognized share parameter or short share path. Clean links won’t work. This cannot verify engagement or restrict private content.
- Analytics with CSV and PDF export
- Stripe billing and an admin dashboard
- An MCP server and REST API so AI agents can manage links

There is no limit on the number of blocks. A profile document can be at most 900,000 UTF-8 bytes, which keeps the draft and published snapshots within D1's row size limit.

To add another page, choose **Create another page** in the dashboard and give it a unique username. In the editor you can adjust the position and zoom of the hero image and upload a separate browser icon; without one, the profile image is the favicon. Changes go public when you publish.

## Profile JSON format

The editor exports and imports version 1 profile documents. Under **Import backup**, **Create a profile with Claude Code or Codex** copies a prompt with the schema and an example. This example uses every block type:

```json
{
  "schemaVersion": 1,
  "profile": {
    "displayName": "Matheson Steplock",
    "bio": "Tech, smart home and occasional comedy",
    "avatar": "https://mathesonsteplock.ca/avatar.jpg",
    "avatarPosition": { "x": 50, "y": 20 },
    "avatarZoom": 1,
    "favicon": "https://mathesonsteplock.ca/favicon.png"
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
          { "platform": "github", "url": "https://github.com/ikifar2012/", "label": "GitHub" }
        ]
      }
    },
    {
      "id": "heading_1",
      "type": "heading",
      "enabled": true,
      "style": {},
      "data": { "text": "Find me online", "level": 2 }
    },
    {
      "id": "link_1",
      "type": "link",
      "enabled": true,
      "style": { "radius": "large", "alignment": "center" },
      "data": {
        "title": "Website",
        "url": "https://mathesonsteplock.ca",
        "description": "Projects and videos"
      }
    },
    {
      "id": "text_1",
      "type": "text",
      "enabled": true,
      "style": {},
      "data": { "text": "Home Assistant addict based in Toronto." }
    },
    {
      "id": "image_1",
      "type": "image",
      "enabled": true,
      "style": {},
      "data": {
        "src": "https://mathesonsteplock.ca/photo.jpg",
        "alt": "Matheson at a desk",
        "caption": "Behind the scenes",
        "href": "https://mathesonsteplock.ca/photos"
      }
    }
  ]
}
```

Block IDs must be unique. External images must use HTTPS, and uploaded Linkeh media paths also work. Links can use HTTP or HTTPS and are upgraded to HTTPS. `avatarPosition` coordinates run from 0 to 100 and `avatarZoom` from 1 to 3. Leave out `favicon`, or set it to `null`, to use the avatar. The validation rules live in [`lib/profile/schema.ts`](lib/profile/schema.ts).

## Getting started

You need:

- Bun 1.4 or newer
- Node.js 22.23+ or 24.22+, for Cloudflare's typed-config CLI
- A Cloudflare account for remote D1 and R2 and for deploying

```sh
bun install
bun run dev
```

Copy `.dev.vars.example` to `.dev.vars` (never commit it), set `BETTER_AUTH_SECRET` to a long random value, then run `bun run db:migrate:local`. D1 and R2 run as local simulations, so you don't need any Cloudflare resources to develop.

Once published, a local profile is at `http://<username>.localhost:5173/` or `http://localhost:5173/<username>`. Auth and the dashboard live at `http://localhost:5173`; those routes redirect there from a creator subdomain or `127.0.0.1` so passkeys and sessions stay consistent.

### Scripts

- `bun run dev`: local Vinext dev server
- `bun run build`: production Worker bundle
- `bun run typecheck`: strict TypeScript check
- `bun run lint`: ESLint
- `bun run format` / `bun run format:check`: format or check with Prettier
- `bun run db:generate`: generate Drizzle SQL migrations
- `bun run db:migrate:local` / `bun run db:migrate:remote`: apply migrations
- `bun run deploy`: build and deploy the Worker and its response cache
- `bun run deploy:prebuilt`: alias for `deploy`; it still rebuilds with the resolved D1 ID

Vinext's Cloudflare integration is in beta, so check Cloudflare's compatibility notes before relying on it in production.

## Deploying to Cloudflare

Create the production resources, either with the CLI or in the dashboard:

```sh
node node_modules/cf/bin/cf d1 create --name linkeh
node node_modules/cf/bin/cf r2 buckets create --name linkeh-media
node node_modules/cf/bin/cf r2 buckets create --name linkeh-cache-bodies
```

The response cache uses Workers Response Store in self-contained mode: one extra R2 bucket and a SQLite Durable Object binding on the Linkeh Worker, with no second Worker. Creator hostnames are resolved on every request and only ever render the published profile, so saving a draft never changes the public page. Local Vite and the Cloudflare CLI share `.wrangler/state` and the same D1 UUID, so migrations apply to the database the app uses.

Auth and the dashboard live on `app.linkeh.ca`. Login, signup and dashboard paths on the apex redirect there so sessions stay on the app host. Keep `APP_URL=https://app.linkeh.ca` in production and don't share auth cookies with creator subdomains.

Passkey-only accounts get an internal, non-deliverable email address because Better Auth requires one. Passkeys need a supported browser and a secure origin (localhost counts). Better Auth rate limits are stored in D1 and identify clients by Cloudflare's `CF-Connecting-IP` header.

### First deployment

`bun run deploy` finds the D1 database named `linkeh` (or creates it), applies pending migrations, then builds and deploys using its ID. Set `CLOUDFLARE_D1_DATABASE_ID` to target a specific existing database. The deploy credentials need D1 read, create and migration permissions as well as Worker deploy permissions.

`cloudflare.config.ts` uses local bindings in development and Linkeh's production domains for routing and passkeys. Set `MEDIA_BASE_URL` to `https://media.linkeh.ca` once that host exists.

For the first deploy, create an ignored `.prod.secrets` with the Worker secrets from `.dev.vars.example` and a long random `BETTER_AUTH_SECRET`. Add `ADMIN_USER_IDS` and the Stripe price IDs if you use those features. They aren't passwords, but keeping them as secrets stops them being reset on each deploy. Set the remaining non-secret values as build variables, log in with `node node_modules/cf/bin/cf auth login`, then:

```sh
bun run deploy --secrets-file .prod.secrets
```

To run migrations on their own:

```sh
node node_modules/cf/bin/cf auth login
CLOUDFLARE_D1_DATABASE_ID=your-database-uuid bun run db:migrate:remote
```

To check a build without provisioning, migrating or uploading anything, run `bun run build` and then `node node_modules/cf/bin/cf deploy --prebuilt --mode production --dry-run`. The `cf` config loader needs the Node invocation; Bun stays the package manager and script runner. CI runs this check on every pull request.

Set up DNS and Worker routes in Cloudflare for `linkeh.ca`, `www.linkeh.ca`, `app.linkeh.ca`, `media.linkeh.ca` and `*.linkeh.ca`. The Worker has `workersDev: false`, so it serves nothing until those routes exist. Creator subdomains need wildcard DNS and a Worker route.

Check migration compatibility with the deployed Worker, and plan for rollback, before shipping schema changes.

### GitHub auto-deploy with Workers Builds

1. Deploy the `linkeh` Worker and create the D1 and R2 resources above. Set `BETTER_AUTH_SECRET` as a **runtime secret** under Settings > Variables and Secrets, and keep it the same on later deploys: rotating it signs users out and can invalidate existing credentials and links.
2. Under **Settings > Builds > Connect**, connect the GitHub repository, pick the production branch and use the repository root.
3. Add `ADMIN_USER_IDS`, `STRIPE_MONTHLY_PRICE_ID` and `STRIPE_YEARLY_PRICE_ID` as Worker secrets when you use those features. If they were plaintext variables, convert them to secrets first. Under build variables, set `SKIP_DEPENDENCY_INSTALL=1`, plus `CLOUDFLARE_D1_DATABASE_ID` for an existing database and `MEDIA_BASE_URL=https://media.linkeh.ca` once its route exists. Build variables are separate from runtime secrets. Use Node.js 22.23+ or 24.22+ in the build image; `package.json` pins Bun.
4. Set the build command to `bun install --frozen-lockfile` and the deploy command to `bun run deploy`. The deploy script applies migrations before building and deploying.
5. Turn off branch previews. The config rejects preview deployments until previews have their own D1, R2, auth origins and secrets, and preview traffic must never touch production data.
6. Check DNS and routes, then push to the production branch.

### Deploy alerts with Hark

The deploy script creates the queues `linkeh-build-events` and `linkeh-build-events-dlq` if they're missing. The Worker consumes Workers Builds events from `linkeh-build-events` and sends successful, failed and canceled production builds to a Hark webhook. It also queues a signup alert after a new account verifies its first recovery email. Signup alerts include the account name and a link to its admin record, but not the recovery email. Failed deliveries retry five times, then land in `linkeh-build-events-dlq`.

1. Create a Hark webhook service and store its URL as the `HARK_WEBHOOK_URL` runtime secret on the `linkeh` Worker. The URL is a credential, so keep it out of the repo and build variables.
2. Deploy, so the script creates both queues and the consumer binding.
3. Subscribe the queue to the `workersBuilds.worker` source for `build.succeeded,build.failed,build.canceled` with the Worker name `linkeh`. Use the queue's **Subscriptions** tab, or:

   ```sh
   node node_modules/wrangler/bin/wrangler.js queues subscription create linkeh-build-events \
     --source workersBuilds.worker \
     --events build.succeeded,build.failed,build.canceled \
     --worker-name linkeh \
     --name linkeh-production-builds
   ```

Events carry an idempotency key built from the build ID and outcome, so retries don't send duplicate notifications. The payload includes the commit hash, message, author and branch when available.

## Features in detail

### Media and analytics

- **Passkeys** need the `passkey` table migration (`bun run db:migrate:local` or `db:migrate:remote`). Set `APP_URL` to the app origin, which Better Auth uses as the WebAuthn relying-party origin and ID.
- **Image uploads** need the `MEDIA` R2 binding. Set `MEDIA_BASE_URL` to `https://media.linkeh.ca` to serve assets from that host; otherwise they come from the app's `/api/media/` route. Uploads are checked by file signature, capped at 5 MB and limited to six per account every five minutes, and the request body is size-capped before multipart parsing. There is no server-side resizing or recompression.
- **Analytics** keep a rolling 90-day window. Creators can pick preset or custom UTC date ranges, compare equal-length periods when the data allows, export CSV and generate a PDF report for brands. The public endpoint records at most 300 profile events per minute and doesn't store visitor IPs or fingerprints. Referral reports keep only the referring hostname, never the path or query. Browsers that omit the referrer are grouped as direct, private or unavailable. New social clicks can be broken down per link using an identifier derived from the creator's destination, not the visitor; older events stay grouped. Short-link redirect counts are separate and may include link previews. PDF reports use self-hosted fonts and warn about characters that can't be displayed. Apply the analytics migration before deploying.

### Custom domains

See the [custom-domain launch guide](docs/custom-domain-launch-guide.md) for the full submission and launch checklist.

Set up Cloudflare for SaaS on the Linkeh zone, with a working fallback origin and a route that sends custom-hostname traffic to this Worker. Set the build variable `CLOUDFLARE_CNAME_TARGET` to the SaaS routing hostname, and the Worker secrets `CLOUDFLARE_ZONE_ID` and `CLOUDFLARE_API_TOKEN` (a zone-scoped token with Custom Hostnames and SSL permissions). DNS stays under the customer's control. Both apex domains and subdomains work.

When a creator adds a domain, Linkeh creates a pending Cloudflare hostname straight away and lists the two DNS records the creator needs: the Linkeh ownership TXT and the routing CNAME. Certificates use Cloudflare HTTP validation, so no certificate record is needed; Cloudflare issues the certificate once the CNAME resolves. The page polls in the background, and the records can be copied or downloaded as one zone file. Linkeh checks its TXT challenge first, and only serves the hostname once Cloudflare reports both the hostname and its certificate as active. Domain setup checks ownership, active status, account recovery, deletion state and paid access. Opening setup only reads provider state. Owners can remove a domain after losing paid access.

Domain Connect is optional and currently automates only the ownership TXT step on eligible Cloudflare DNS zones. Routing and certificate records are still manual, and root domains aren't supported. To enable it:

1. Submit `docs/linkeh.ca.customdomain.json` to the Domain Connect templates repository and have Cloudflare onboard it.
2. Generate an RSA signing key and publish the public key under `domainconnect.linkeh.ca`, following the [Domain SDK guide](https://www.domain-sdk.dev/blog/domain-connect).
3. Set the build variable `DOMAIN_CONNECT_KEY_HOST` (for example `_dcpubkeyv1`) and the Worker secret `DOMAIN_CONNECT_PRIVATE_KEY` to the PEM private key.

The template check must pass before users are redirected. Without any of this, the manual flow works as normal.

### Passkey recovery email

Passkeys are the sign-in method, but creators must verify a recovery email when they set up their account, and existing creators are prompted once email delivery is configured. If someone loses their passkeys, an emailed link lets them register one replacement passkey. The link doesn't create a session. Links and codes expire after 15 minutes, codes allow five attempts, and recovery requests are rate-limited. Linkeh stores keyed hashes of recovery secrets, never the secrets.

For Nightmail, verify the sending domain in your workspace, create a send-only API key and set it as the `NIGHTMAIL_API_KEY` runtime secret. Set `NIGHTMAIL_FROM` to a verified sender as a production build variable (or in local config). Apply the D1 migrations first. Without both settings, existing creators can still sign in and manage their accounts, but new accounts can't be created. A successful Nightmail response means the message was queued, not delivered.

### Privacy and account deletion

The privacy notice names Matheson Steplock and privacy@mathesonsteplock.ca by default; override them with the build variables `PRIVACY_OPERATOR_NAME` and `PRIVACY_CONTACT_EMAIL`. Check the [production privacy notes](docs/privacy-production.md) and the notice against the live service before launch.

Settings offer a JSON data export, per-page analytics controls and passkey-confirmed account deletion. The export references uploaded images rather than including the files, and summarizes analytics by day. Users must disconnect their custom domains before deleting. Deletion removes the account's R2 images and then cascades through its D1 records. New uploads pause during cleanup, and it can be retried if it fails. Images already cached by browsers or third parties, and data in provider logs or backups, are outside the deletion.

### Stripe billing

Two recurring Stripe prices cover short links, custom domains and analytics across all of an account's pages. Create active CAD prices of CA$3.50 monthly and CA$30 yearly, and set their IDs as the Worker secrets `STRIPE_MONTHLY_PRICE_ID` and `STRIPE_YEARLY_PRICE_ID`. Also set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` as Worker secrets (or in `.dev.vars` locally).

Create a webhook endpoint at `https://app.linkeh.ca/api/stripe/webhook` subscribed to:

- `checkout.session.completed`, `checkout.session.expired`, `checkout.session.async_payment_succeeded` and `checkout.session.async_payment_failed`
- `customer.subscription.created`, `customer.subscription.updated` and `customer.subscription.deleted`

Turn on Stripe's customer portal and cancellation settings, and apply the D1 migrations before enabling billing. Test with Stripe test credentials and a forwarded webhook before going live.

A signed webhook delivery enqueues a Cloudflare Workflow before the endpoint responds. The workflow records Checkout outcomes and retries subscription reconciliation. Monitor failed `linkeh-payment` Workflow instances, and reconcile or replay failures before depending on billing in production. Duplicate deliveries can start several instances, so the steps are idempotent and reconcile against current Stripe state. Checkout uses a database reservation and Stripe idempotency keys.

Access is granted by an active or trialing subscription on either configured price, an active administrator-granted trial, or a configured administrator account. Returning from Checkout grants nothing; Stripe has to deliver a signed webhook. When access ends, custom domains and short links stop resolving and start working again if it's restored, with their settings kept. Domains can still be removed and links paused without paid access. Analytics collection and privacy controls don't depend on a subscription. Existing users aren't grandfathered automatically, so plan a migration or rollout before enabling the paywall in production. Cancel subscriptions and close open Checkout sessions before deleting an account.

Billing uses the verified recovery email, not the internal passkey placeholder. A durable checkout order reserves one checkout per account, and interrupted requests retry with the same Stripe idempotency key. Customers can resume or close an open checkout before choosing another interval. Stripe customers are reused for the same account, and for the same verified email after the previous account has been deleted. Stripe keeps customer records under its own retention policy. Duplicate or ambiguous customer matches and unrecoverable checkout attempts fail closed and need manual reconciliation in Stripe. Don't delete the order or start another checkout until the original Stripe session is resolved.

### Subscriber administration and free trials

Set `ADMIN_USER_IDS` to a comma-separated list of trusted account IDs, in `.dev.vars` locally or as a Worker secret in production. An account's ID appears in its JSON export. Only those accounts can open `/dashboard/admin`, so keep the list short. Changing a runtime secret publishes a new Worker version without a rebuild.

Admins can search accounts, refresh subscription status, open linked Stripe customers, grant a 14-day free trial and revoke it. Trials don't create Stripe subscriptions or collect a card, don't convert to paid plans, and end on their own. Grants and revocations are logged in D1 and deleted with the recipient's account. Set up and verify Stripe separately for payment support.

## AI agent access

Create a token under **Settings → AI agents**, then let an agent add links and short links for you.

- **MCP:** connect a client to `https://<app-origin>/api/mcp` (Streamable HTTP) with `Authorization: Bearer lnk_…`.
- **Chat apps (Claude, ChatGPT):** add the MCP URL as a custom connector. The server is an OAuth 2.1 provider (`@better-auth/mcp`) with dynamic client registration, PKCE and a consent page at `/account/consent`. Discovery is at `/.well-known/oauth-protected-resource` and `/.well-known/oauth-authorization-server/api/auth`. ChatGPT limits custom MCP connectors to some plans. **Meta Muse** builds connectors in chat from the MCP URL and accepts a `lnk_` token as a bearer credential. OAuth connections made before consent-bound tokens existed need to reconnect.
- **Scalar** is self-hosted at `/api/agent/docs` on the app origin. Search endpoints and copy language-specific snippets or typed `openapi-fetch` examples without signing in. For live requests, create a token in Agents and paste it without the Bearer prefix. The portal asks before sending POST requests. Reload to clear authorization.
- New API tokens default to read-only for one hour. Choose read and write access to publish changes. Other lifetimes are one day, 30 days or no expiry. Scopes cover all pages, including drafts. Existing unscoped keys retain full access until revoked. Both MCP and REST enforce these permissions. Before rolling back to a Worker without scope checks, revoke scoped tokens or backport the permission checks.
- **REST:** `POST /api/agent/<tool>` with a JSON body (`GET` for reads except report exports). The spec is at `/api/agent/openapi.json`.
- **Tools:** `list_pages`, `list_links`, `add_link`, `set_link_gate`, `remove_link`, `list_short_links`, `create_short_link`.

```sh
curl -X POST https://<app-origin>/api/agent/add_link \
  -H "Authorization: Bearer $LINKEH_TOKEN" -H "Content-Type: application/json" \
  -d '{"title":"Website","url":"https://mathesonsteplock.ca"}'
```

Use `list_links` to read each draft link’s ID, `unlockPost` and `promoCode`. Set either gate when calling `add_link`. To replace a gate, call `set_link_gate` with the link ID and either a full X, Instagram or TikTok post URL in `unlockPost` or a `promoCode`. Use `{"id":"link_1","clear":true,"publish":false}` to remove only the gate in the draft. Post URLs are saved without tracking parameters.

Links on a published page go live immediately. If publishing fails, or its outcome is uncertain after the save, the result includes the mutation ID and `publicationError`; don't retry a saved mutation. Short links need a subscription or trial and an active custom domain.
