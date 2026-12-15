import { env } from "cloudflare:workers";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const canonical = new URL("/api/agent/docs", env.APP_URL);
  if (new URL(request.url).origin !== canonical.origin) return Response.redirect(canonical, 307);
  return new Response(
    `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Linkeh API reference · Swagger UI</title>
  <link rel="stylesheet" href="/swagger-ui/swagger-ui.css">
  <style>
    body { margin: 0; background: #fafafa; color: #202328; font: 16px/1.5 system-ui, sans-serif }
    header { background: #171819; color: white }
    header nav, .notice { max-width: 1460px; margin: auto; padding: 18px 20px; box-sizing: border-box }
    header nav { display: flex; align-items: center; flex-wrap: wrap; gap: 12px 24px }
    header strong { margin-right: auto; letter-spacing: -.03em; font-size: 20px }
    header a { color: inherit; text-underline-offset: 4px; font-size: 14px }
    .notice { border-bottom: 1px solid #ddd; font-size: 15px }
    .swagger-ui .info { margin: 24px 0 }
    .swagger-ui .opblock .opblock-summary-path { overflow-wrap: anywhere }
    @media (max-width: 640px) { .swagger-ui .opblock-summary-description { display: none } }
  </style>
  <script defer src="/swagger-ui/swagger-ui-bundle.js"></script>
  <script defer src="/linkeh-api-docs.js"></script>
</head>
<body>
  <header><nav><strong>Linkeh API</strong><a href="/dashboard/agents">Manage tokens</a><a href="/api/agent/openapi.json">OpenAPI JSON</a></nav></header>
  <p class="notice"><strong>Try it out uses your live account.</strong> Choose Authorize and enter your Linkeh token without the Bearer prefix. POST requests can publish changes or delete data. Reload to clear the token.</p>
  <main id="swagger-ui"><p class="notice">Loading the API reference…</p></main>
</body>
</html>`,
    {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Content-Security-Policy":
          "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
        "Referrer-Policy": "no-referrer",
        "X-Content-Type-Options": "nosniff",
        "X-Robots-Tag": "noindex",
      },
    },
  );
}
