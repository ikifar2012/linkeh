import { env } from "cloudflare:workers";
import { auth } from "@/lib/server/auth";
import { getHomeProfileDetails, getSelectedProfile } from "@/lib/server/profile/selection";
import { creatorAddress } from "@/lib/profile/address";
import { safeMigrateProfileDocument } from "@/lib/profile/schema";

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
  let page: { name: string; avatar: string | null; url: string; published: boolean } | null = null;
  if (session) {
    const profile = await getSelectedProfile(session.user.id);
    if (profile) {
      const details = await getHomeProfileDetails(session.user.id, profile.id);
      if (!details) return Response.json({ signedIn: true, page: null }, { headers });
      const published = Boolean(details.published);
      let name = profile.username;
      let avatar: string | null = null;
      try {
        const raw = details.json;
        const parsed = safeMigrateProfileDocument(JSON.parse(raw ?? "null"));
        if (parsed.success) {
          name = parsed.data.profile.displayName || name;
          avatar = parsed.data.profile.avatar
            ? new URL(parsed.data.profile.avatar, appOrigin).toString()
            : null;
        }
      } catch {
        /* The page name still works if its saved document needs recovery. */
      }
      page = {
        name,
        avatar,
        published,
        url: published
          ? details.hostname
            ? `https://${details.hostname}`
            : creatorAddress(profile.username, runtime.BASE_DOMAIN, appOrigin)
          : new URL("/dashboard/profile", appOrigin).toString(),
      };
    }
  }
  return Response.json({ signedIn: Boolean(session), page }, { headers });
}
