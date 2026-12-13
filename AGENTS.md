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
- `tests/` contains legacy Bun tests that are no longer maintained or run.
- Root configuration files define the build, Cloudflare deployment, styling, and tooling; `worker.ts` is the Worker entry point.
- `cloudflare.config.ts` declares Worker bindings, including D1, R2, assets, the payment workflow, runtime secrets and text values; the Vinext response-store helper supplies its cache bindings. Keep it aligned with the bindings the application uses.
- `scripts/deploy.mjs` resolves or creates the D1 database, applies pending migrations, and builds and deploys with its ID.
- Recovery email templates use React Email and Tailwind. `scripts/render-recovery-emails.ts` pre-renders them during the build; commit the generated templates when changing their source.

Use descriptive filenames that reflect a module's responsibility instead of generic `index.ts` files. Keep framework-required filenames such as `page.tsx` and `route.ts` where needed.

## Icons

- Always use animated Lucide icons for app UI. Source icon components from the Lucide Animated registry at `lucide-animated.com`; do not add static `lucide-react` icons.
- Install registry icons with Bun, for example: `bunx shadcn@latest add "https://lucide-animated.com/r/bot-message-square.json"`. Do not use `pnpm dlx` in this project.
- Reuse installed animated icon components where they fit. Keep motion responsive to interaction and respect reduced-motion preferences.

# Tests

Do not write, update, or run tests in this project, including `bun test`. Validate changes with `bun run typecheck` and `bun run build` instead.

# Git workflow

Make changes on feature branches and submit them through pull requests; never write directly to main.

Keep generated pull request descriptions and comments descriptive, professional, human-readable, and concise; avoid walls of text. Include the attribution: "Generated on behalf of <username> by <model>." Separate the attribution from the preceding text with a Markdown horizontal rule. Use the actual username and model when known; do not guess them.

Format pull request descriptions and comments with GitHub-flavored Markdown for readability: use short paragraphs, lists, headings, links, and code formatting where useful, without adding unnecessary structure.

Whenever possible, agents should attach real screenshots of the changes to the pull request description.

Have agents babysit pull requests through code review, address feedback, and continue until the required approvals are in place and the pull requests are merged.
