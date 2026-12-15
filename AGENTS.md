# UI SDK

Before using ui-sdk, follow the ui-sdk skill if it is installed, and read `node_modules/@ui-sdk/react/docs/llms.txt`. When building a new component, also search `node_modules/@ui-sdk/react/docs/core.md` by heading and read `node_modules/@ui-sdk/react/docs/rendering.md`.

# Project stack and libraries

- Vinext, React, TypeScript, Vite, and Bun for the application and build tooling.
- `htmlparser2` for Worker-safe parsing when producing negotiated Markdown responses.
- Cloudflare Workers, D1, and R2 for hosting, database, and object storage; `cf` and Wrangler for Cloudflare tooling.
- Better Auth and `@better-auth/passkey` for authentication and passkeys.
- Nightmail's HTTP API for verification and account recovery emails.
- React Email for recovery email templates, rendered as HTML alongside plain text.
- Drizzle ORM and Drizzle Kit for database access and migrations.
- shadcn/ui with Base UI primitives, `cmdk` for the dashboard command palette, Tailwind CSS, and UI SDK (`@ui-sdk/core` and `@ui-sdk/react`) for UI components and styling.
- Liquid Glass UI for nearby public links and the draggable group lens, native CSS glass for social icons and fallback surfaces, Motion for animation, and Lucide Animated components sourced from its registry for app icons.
- dnd-kit for drag and drop and Number Flow for animated numbers.
- Domain SDK (`@opencoredev/domain-sdk`) for custom domains and Cloudflare for SaaS.
- Stripe SDK (`stripe`) for billing and webhooks.
- Zod for validation, and pdf-lib with fontkit for PDF generation.

# Project structure

Keep `AGENTS.md` up to date when changes affect the project stack, structure, conventions, or workflow; remove or revise guidance that is no longer accurate.

- `app/` contains routes, layouts, pages, route handlers, and route-specific server actions and components. `app/dashboard/` holds the authenticated dashboard, including agent connection and token setup in `app/dashboard/agents/`; `app/api/` holds API endpoints, `app/[username]/` public profiles, and `app/s/` short-link redirects.
- `components/` contains shared UI and profile components; `components/ui/` contains UI primitives, and `components/liquid-glass/` contains glass components.
- `lib/` contains shared application logic. `lib/server/` groups server-side operations by feature, `lib/client/` holds browser helpers and hooks, and `lib/profile/` holds profile schemas, themes, and related utilities.
- `db/` defines the Drizzle schema; `migrations/` contains database migrations and their metadata.
- `public/` contains static assets, `scripts/` maintenance scripts, `types/` environment and Cloudflare type declarations, and `docs/` operational guides and configuration documents.
- Public link styling resolves page defaults, then group overrides (including Main), then individual link overrides. Keep the editor and published page aligned through `resolveLinkStyle` in `lib/profile/theme.ts`.
- Signup starts in `app/signup/`. Server actions verify the recovery email before passkey enrollment. `lib/server/account/signup.ts` binds a short-lived signup ticket to Better Auth’s registration challenge. Keep the internal auth identity separate from the verified recovery address and public profile.
- Agent access: users create `lnk_` bearer tokens in Settings, backed by the Better Auth API key plugin (`apikey` table, 60 requests per minute per key). `lib/server/agents/tools.ts` is the single tool registry behind the MCP server (`app/api/mcp`), the REST endpoints (`app/api/agent/[tool]`), and the OpenAPI document; add new agent capabilities there and mention them in `app/llms.txt/route.ts`. The MCP route also accepts OAuth access tokens for chat apps (Claude, ChatGPT): `@better-auth/mcp` is the OAuth provider (DCR, `/account/consent`, `/.well-known/*` routes, `oauth*` and `jwks` tables), `withAgent` in `lib/server/agents/http.ts` accepts either credential, and the resource URL must stay `${APP_URL}/api/mcp`.
- Self-host Scalar at `/api/agent/docs` on the app origin. Dev and build prepare a content-hashed `@scalar/api-reference` bundle with `scripts/prepare-scalar.mjs`. Keep the spec at `/api/agent/openapi.json` generated from the shared tool registry. Keep third-party requests and persistent authorization disabled. Require confirmation before live console writes. Define typed results, tags and request examples in `lib/server/agents/contracts.ts` for every tool. Enforce scope in the shared dispatcher and filter MCP discovery for read-only tokens. Existing unscoped keys retain full access. New tokens default to read-only for one hour.
- Implement full MCP support alongside every new or changed creator-facing management feature. Cover discovery, reading, creating, editing and clearing settings as applicable through dedicated tools, without requiring full-document replacement. Reuse dashboard validation, normalization, authorization and draft/publish behavior. Update REST/OpenAPI through the shared registry, the Agents page, `app/llms.txt/route.ts` and README in the same PR. Keep authentication and security-sensitive actions that require user presence in the dashboard.
- `tests/` contains legacy Bun tests that are no longer maintained or run.
- Root configuration files define the build, Cloudflare deployment, styling, and tooling; `worker.ts` is the Worker entry point.
- `cloudflare.config.ts` declares Worker bindings, including D1, R2, assets, the payment workflow, runtime secrets and text values; the Vinext response-store helper supplies its cache bindings. Keep it aligned with the bindings the application uses.
- `scripts/deploy.mjs` resolves or creates the D1 database, applies pending migrations, and builds and deploys with its ID.
- Recovery email templates use React Email and Tailwind. `scripts/render-recovery-emails.ts` pre-renders them during the build; commit the generated templates when changing their source.

Use descriptive filenames that reflect a module's responsibility instead of generic `index.ts` files. Keep framework-required filenames such as `page.tsx` and `route.ts` where needed.

## Public pages and previews

- The root route in `app/page.tsx` serves both marketing and creator hosts. Keep hostname checks consistent across viewport, metadata, content, robots, Markdown and host-specific sitemaps. Maintain the canonical URL, social cards and structured data when changing marketing copy.
- The homepage embeds the published `mstep.link/?preview=home` page. Keep the framed-preview analytics exclusion in `components/public-profile-analytics.tsx`. Ordinary direct visits must still count.
- Use `PublicProfile` in preview mode for drafts and reuse product components for paid examples. Label sample data. Keep the feature list, pricing and structured data in `components/home-features.tsx` aligned with billing and access rules.
- Link blocks can use either `data.unlockPost` or `data.promoCode`. Keep gated destinations out of public button props and require a recognized share parameter or short share path and validate the platform and post ID against the active published block via `/api/unlock`. Never read the clipboard in the background. Matching URLs cannot prove a platform action or protect confidential content. When rolling back, retain the optional `unlockPost` schema reader and gate renderer for existing documents.
- Preserve the profile entrance sequence, native long-press and scroll gestures, and reduced-motion and reduced-transparency preferences. Clear press feedback on cancellation, navigation and page restoration. Keep editor previews working inside their own scroll container.
- Keep glass optimizations in the profile wrappers. Share viewport observation, mount canvases only near the viewport and retain the CSS fallback. Avoid changing the vendored renderer in `components/liquid-glass/`.

## Performance and data access

- Share repeated reads within a server render with React `cache`. Use `requestSession()` for dashboard rendering. Keep sessions, draft data, hostname resolution and entitlement decisions out of cross-request caches. Recheck ownership and revision constraints on writes.
- Use `profileHasPaidAccess()` for public SQL queries joined to `profiles`. Keep subscription, trial, revocation and admin rules aligned with `getAccess()`. Verify active profiles and verified active domains before serving custom hosts or redirects.
- Bind owner IDs to the authenticated session or agent identity. Use `lib/server/profile/ownership.ts` inside writes as well as checking ownership on reads. Keep domain setup page loads read-only. Apply the same domain setup rules to agents and the dashboard, preserving owner access to disconnect domains and pause links after a plan expires.
- Select just the columns a caller needs. Public reads must exclude draft JSON. Analytics views need publication status and clicks also need the published document for target validation. Use D1 batches for independent report reads and preserve rate limits.
- Migration `0023_analytics_hourly.sql` backfills hourly totals and maintains them through insert and delete triggers. Treat raw events as append-only until pruning or deletion. If introducing event updates, maintain the corresponding counts too. Keep trigger SQL alongside schema changes and preserve it during table rebuilds. Run expired-event cleanup in bounded batches with the Worker execution context after recording the event.
- Use `lib/server/analytics/hourly.ts` for totals and daily charts. Ranges include the start and exclude the end in UTC. Read partial boundary hours from raw events. Keep the 90-day comparison cutoff, referrer totals, and totals beyond the top 100 rows accurate.
- Avoid shipping editor validation, PDF generation or dashboard code to public profiles. Measure production chunks, request latency and database work separately. Report the dataset, environment and limits of any speedup claim.
- Keep storage compatible with previously deployed readers when extending the profile schema. Plan for rollback before writing new enum values to drafts or published snapshots.

## Icons

- Always use animated Lucide icons for app UI. Source icon components from the Lucide Animated registry at `lucide-animated.com`; do not add static `lucide-react` icons.
- Install registry icons with Bun, for example: `bunx shadcn@latest add "https://lucide-animated.com/r/bot-message-square.json"`. Do not use `pnpm dlx` in this project.
- Reuse installed animated icon components where they fit. Keep motion responsive to interaction and respect reduced-motion preferences.
- Social brand marks use `lib/profile/social-platforms.ts` and `components/social-brand-paths.ts`. Keep labels, host aliases, import recognition and the picker aligned. Use `lib/profile/link-icons.ts` for lightweight URL recognition and pass only validated hostnames to favicon providers.

# Tests

Do not write, update, or run tests in this project, including `bun test`. Validate changes with `bun run typecheck` and `bun run build` instead. For deployment-sensitive changes, follow the build with the CI dry run, `node node_modules/cf/bin/cf deploy --prebuilt --mode production --dry-run`. A dry run does not apply D1 migrations or deploy the Worker.

# Git workflow

Make changes on feature branches and submit them through pull requests; never write directly to main.

Keep generated pull request descriptions and comments descriptive, professional, human-readable, and concise; avoid walls of text. Include the attribution: "Generated on behalf of <username> by <model>." Separate the attribution from the preceding text with a Markdown horizontal rule. Use the actual username and model when known; do not guess them.

Format pull request descriptions and comments with GitHub-flavored Markdown for readability: use short paragraphs, lists, headings, links, and code formatting where useful, without adding unnecessary structure.

Whenever possible, attach real screenshots of the changes to the pull request description.

Monitor pull requests through checks and review. Investigate actionable feedback and respect required approvals. Merge when the user has authorized merging that change. Keep unrelated local edits out of commits.
