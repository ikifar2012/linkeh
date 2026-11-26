import { headers } from "next/headers";
import { env } from "cloudflare:workers";
import { auth } from "@/lib/server/auth";

export const dynamic = "force-dynamic";
export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user)
    return new Response("Sign in to export your data.", {
      status: 401,
      headers: { "Cache-Control": "no-store" },
    });
  const id = session.user.id;
  const queries = [
    env.DB.prepare(
      "SELECT id, name, email, email_verified, image, created_at, updated_at FROM user WHERE id = ?",
    ).bind(id),
    env.DB.prepare(
      "SELECT id, name, credential_id, public_key, counter, device_type, backed_up, transports, created_at, aaguid FROM passkey WHERE user_id = ?",
    ).bind(id),
    env.DB.prepare(
      "SELECT id, account_id, provider_id, scope, created_at, updated_at FROM account WHERE user_id = ?",
    ).bind(id),
    env.DB.prepare(
      "SELECT id, ip_address, user_agent, created_at, updated_at, expires_at FROM session WHERE user_id = ?",
    ).bind(id),
    env.DB.prepare("SELECT email, verified_at FROM recovery_emails WHERE user_id = ?").bind(id),
    env.DB.prepare(
      "SELECT stripe_customer_id, status, updated_at FROM billing_accounts WHERE user_id = ?",
    ).bind(id),
    env.DB.prepare(
      "SELECT id, email, price_id, interval, state, stripe_customer_id, stripe_session_id, stripe_subscription_id, created_at, updated_at FROM billing_orders WHERE user_id = ?",
    ).bind(id),
    env.DB.prepare(
      `SELECT p.id, p.username, p.status, p.analytics_enabled, p.created_at, p.updated_at, d.draft_json, d.draft_username, d.draft_revision, d.published_json, d.published_revision, d.published_at FROM profiles p LEFT JOIN profile_documents d ON d.profile_id = p.id WHERE p.owner_id = ?`,
    ).bind(id),
    env.DB.prepare(
      "SELECT d.profile_id, d.hostname, d.verified_at, d.status, d.created_at FROM custom_domains d JOIN profiles p ON p.id = d.profile_id WHERE p.owner_id = ?",
    ).bind(id),
    env.DB.prepare(
      "SELECT l.* FROM short_links l JOIN profiles p ON p.id = l.profile_id WHERE p.owner_id = ?",
    ).bind(id),
    env.DB.prepare(
      "SELECT c.* FROM short_link_clicks c JOIN short_links l ON l.id = c.short_link_id JOIN profiles p ON p.id = l.profile_id WHERE p.owner_id = ?",
    ).bind(id),
    env.DB.prepare(
      `SELECT e.profile_id, e.kind, e.block_id, e.social_target, e.social_label, e.referrer_host, date(e.occurred_at / 1000, 'unixepoch') AS day, count(*) AS events FROM analytics_events e JOIN profiles p ON p.id = e.profile_id WHERE p.owner_id = ? GROUP BY e.profile_id, e.kind, e.block_id, e.social_target, e.social_label, e.referrer_host, day`,
    ).bind(id),
  ];
  const [
    account,
    passkeys,
    linkedAccounts,
    sessions,
    recoveryEmail,
    billingAccount,
    billingOrders,
    profiles,
    domains,
    shortLinks,
    shortLinkClicks,
    profileAnalytics,
  ] = await env.DB.batch(queries);
  return Response.json(
    {
      exportedAt: new Date().toISOString(),
      note: "Profile JSON includes references to images, not the image files. Profile analytics are summarized by day; session tokens, private secrets, and security challenges are excluded.",
      account: account.results[0] ?? null,
      passkeys: passkeys.results,
      linkedAccounts: linkedAccounts.results,
      sessions: sessions.results,
      recoveryEmail: recoveryEmail.results[0] ?? null,
      billingAccount: billingAccount.results[0] ?? null,
      billingOrders: billingOrders.results,
      profiles: profiles.results,
      domains: domains.results,
      shortLinks: shortLinks.results,
      shortLinkClicks: shortLinkClicks.results,
      profileAnalytics: profileAnalytics.results,
    },
    {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Disposition": 'attachment; filename="linkeh-data.json"',
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}
