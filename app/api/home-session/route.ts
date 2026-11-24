import { env } from "cloudflare:workers";
import { auth } from "@/lib/server/auth";

export async function GET(request: Request) {
  const runtime = env as unknown as CloudflareEnv;
  const origin = request.headers.get("origin");
  const appOrigin = new URL(runtime.APP_URL).origin;
  const marketingOrigins =
    runtime.BASE_DOMAIN === "localhost"
      ? [appOrigin]
      : [`https://${runtime.BASE_DOMAIN}`, `https://www.${runtime.BASE_DOMAIN}`];
  const allowedOrigin = origin && marketingOrigins.includes(origin) ? origin : null;
  const session = await auth.api.getSession({ headers: request.headers });
  const headers = new Headers({ "Cache-Control": "private, no-store", Vary: "Origin" });
  if (allowedOrigin) {
    headers.set("Access-Control-Allow-Origin", allowedOrigin);
    headers.set("Access-Control-Allow-Credentials", "true");
  }
  return Response.json({ signedIn: Boolean(session) }, { headers });
}
