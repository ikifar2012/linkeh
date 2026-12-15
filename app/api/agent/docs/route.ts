import scalarAsset from "@/lib/server/agents/scalar-asset.js";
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
  <title>Linkeh Developers · API reference</title>
  <link rel="icon" href="/linkeh-icon.png">
  <style>
    body {margin:0; font: 15px/1.5 system-ui,sans-serif; color-scheme:light dark}
    #developer-nav {display:flex; align-items:center; flex-wrap:wrap; gap:12px 22px; background:#151519; color:#fff; padding:14px clamp(16px,4vw,48px)}
    #developer-nav strong {display:flex; gap:10px; align-items:center; margin-right:auto; font-size:18px;letter-spacing:-.04em}
    #developer-nav a {color:#ececf1;text-decoration:none;font-size:14px}
    #developer-nav a:hover {text-decoration:underline}
    #developer-nav img {border-radius:7px}
    #reference {--scalar-sidebar-top:0px}
  </style>
  <script defer src="${scalarAsset}"></script>
</head>
<body>
  <nav id="developer-nav" aria-label="Developer resources">
    <strong><img src="/linkeh-icon.png" width="28" height="28" alt="">Linkeh Developers</strong>
    <a href="/dashboard/agents">Manage tokens</a><a href="/api/agent/openapi.json">OpenAPI JSON</a>
  </nav>
  <main id="reference"><p>Loading the API reference…</p></main>
</body>
</html>`,
    {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Content-Security-Policy":
          "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
        "Referrer-Policy": "no-referrer",
        "X-Content-Type-Options": "nosniff",
        "X-Robots-Tag": "noindex",
      },
    },
  );
}
