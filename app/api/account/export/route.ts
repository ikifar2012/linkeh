import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { headers } from "next/headers";
import { env } from "cloudflare:workers";
import * as schema from "@/db/schema";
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
  const db = drizzle(env.DB);
  const queries = [
    db
      .select({
        id: schema.users.id,
        name: schema.users.name,
        email: schema.users.email,
        email_verified: sql<number>`${schema.users.emailVerified}`,
        image: schema.users.image,
        created_at: sql<number>`${schema.users.createdAt}`,
        updated_at: sql<number>`${schema.users.updatedAt}`,
      })
      .from(schema.users)
      .where(eq(schema.users.id, id)),
    db
      .select({
        id: schema.passkeys.id,
        name: schema.passkeys.name,
        credential_id: schema.passkeys.credentialID,
        public_key: schema.passkeys.publicKey,
        counter: schema.passkeys.counter,
        device_type: schema.passkeys.deviceType,
        backed_up: sql<number>`${schema.passkeys.backedUp}`,
        transports: schema.passkeys.transports,
        created_at: sql<number | null>`${schema.passkeys.createdAt}`,
        aaguid: schema.passkeys.aaguid,
      })
      .from(schema.passkeys)
      .where(eq(schema.passkeys.userId, id)),
    db
      .select({
        id: schema.accounts.id,
        account_id: schema.accounts.accountId,
        provider_id: schema.accounts.providerId,
        scope: schema.accounts.scope,
        created_at: sql<number>`${schema.accounts.createdAt}`,
        updated_at: sql<number>`${schema.accounts.updatedAt}`,
      })
      .from(schema.accounts)
      .where(eq(schema.accounts.userId, id)),
    db
      .select({
        id: schema.sessions.id,
        ip_address: schema.sessions.ipAddress,
        user_agent: schema.sessions.userAgent,
        created_at: sql<number>`${schema.sessions.createdAt}`,
        updated_at: sql<number>`${schema.sessions.updatedAt}`,
        expires_at: sql<number>`${schema.sessions.expiresAt}`,
      })
      .from(schema.sessions)
      .where(eq(schema.sessions.userId, id)),
    db
      .select({ email: schema.recoveryEmails.email, verified_at: schema.recoveryEmails.verifiedAt })
      .from(schema.recoveryEmails)
      .where(eq(schema.recoveryEmails.userId, id)),
    db
      .select({
        stripe_customer_id: schema.billingAccounts.stripeCustomerId,
        status: schema.billingAccounts.status,
        updated_at: schema.billingAccounts.updatedAt,
      })
      .from(schema.billingAccounts)
      .where(eq(schema.billingAccounts.userId, id)),
    db
      .select({
        id: schema.billingOrders.id,
        email: schema.billingOrders.email,
        price_id: schema.billingOrders.priceId,
        interval: schema.billingOrders.interval,
        state: schema.billingOrders.state,
        stripe_customer_id: schema.billingOrders.stripeCustomerId,
        stripe_session_id: schema.billingOrders.stripeSessionId,
        stripe_subscription_id: schema.billingOrders.stripeSubscriptionId,
        created_at: schema.billingOrders.createdAt,
        updated_at: schema.billingOrders.updatedAt,
      })
      .from(schema.billingOrders)
      .where(eq(schema.billingOrders.userId, id)),
    db
      .select({
        granted_at: schema.trialGrants.grantedAt,
        expires_at: schema.trialGrants.expiresAt,
        revoked_at: schema.trialGrants.revokedAt,
      })
      .from(schema.trialGrants)
      .where(eq(schema.trialGrants.userId, id)),
    db
      .select({
        id: schema.profiles.id,
        username: schema.profiles.username,
        status: schema.profiles.status,
        analytics_enabled: sql<number>`${schema.profiles.analyticsEnabled}`,
        created_at: schema.profiles.createdAt,
        updated_at: schema.profiles.updatedAt,
        draft_json: schema.profileDocuments.draftJson,
        draft_username: schema.profileDocuments.draftUsername,
        draft_revision: schema.profileDocuments.draftRevision,
        published_json: schema.profileDocuments.publishedJson,
        published_revision: schema.profileDocuments.publishedRevision,
        published_at: schema.profileDocuments.publishedAt,
      })
      .from(schema.profiles)
      .leftJoin(schema.profileDocuments, eq(schema.profileDocuments.profileId, schema.profiles.id))
      .where(eq(schema.profiles.ownerId, id)),
    db
      .select({
        profile_id: schema.customDomains.profileId,
        hostname: schema.customDomains.hostname,
        verified_at: schema.customDomains.verifiedAt,
        status: schema.customDomains.status,
        created_at: schema.customDomains.createdAt,
      })
      .from(schema.customDomains)
      .innerJoin(schema.profiles, eq(schema.customDomains.profileId, schema.profiles.id))
      .where(eq(schema.profiles.ownerId, id)),
    db
      .select({
        id: schema.shortLinks.id,
        profile_id: schema.shortLinks.profileId,
        slug: schema.shortLinks.slug,
        destination: schema.shortLinks.destination,
        title: schema.shortLinks.title,
        active: sql<number>`${schema.shortLinks.active}`,
        created_at: schema.shortLinks.createdAt,
        updated_at: schema.shortLinks.updatedAt,
      })
      .from(schema.shortLinks)
      .innerJoin(schema.profiles, eq(schema.shortLinks.profileId, schema.profiles.id))
      .where(eq(schema.profiles.ownerId, id)),
    db
      .select({
        short_link_id: schema.shortLinkClicks.shortLinkId,
        day: schema.shortLinkClicks.day,
        referrer_host: schema.shortLinkClicks.referrerHost,
        clicks: schema.shortLinkClicks.clicks,
      })
      .from(schema.shortLinkClicks)
      .innerJoin(schema.shortLinks, eq(schema.shortLinkClicks.shortLinkId, schema.shortLinks.id))
      .innerJoin(schema.profiles, eq(schema.shortLinks.profileId, schema.profiles.id))
      .where(eq(schema.profiles.ownerId, id)),
    db
      .select({
        profile_id: schema.analyticsEvents.profileId,
        kind: schema.analyticsEvents.kind,
        block_id: schema.analyticsEvents.blockId,
        social_target: schema.analyticsEvents.socialTarget,
        social_label: schema.analyticsEvents.socialLabel,
        referrer_host: schema.analyticsEvents.referrerHost,
        day: sql<string>`date(${schema.analyticsEvents.occurredAt} / 1000, 'unixepoch')`,
        events: sql<number>`count(*)`,
      })
      .from(schema.analyticsEvents)
      .innerJoin(schema.profiles, eq(schema.analyticsEvents.profileId, schema.profiles.id))
      .where(eq(schema.profiles.ownerId, id))
      .groupBy(
        schema.analyticsEvents.profileId,
        schema.analyticsEvents.kind,
        schema.analyticsEvents.blockId,
        schema.analyticsEvents.socialTarget,
        schema.analyticsEvents.socialLabel,
        schema.analyticsEvents.referrerHost,
        sql`date(${schema.analyticsEvents.occurredAt} / 1000, 'unixepoch')`,
      ),
  ] as const;
  const [
    account,
    passkeys,
    linkedAccounts,
    sessions,
    recoveryEmail,
    billingAccount,
    billingOrders,
    trials,
    profiles,
    domains,
    shortLinks,
    shortLinkClicks,
    profileAnalytics,
  ] = await db.batch(queries);
  return Response.json(
    {
      exportedAt: new Date().toISOString(),
      note: "Profile JSON includes references to images, not the image files. Profile analytics are summarized by day; session tokens, private secrets, and security challenges are excluded.",
      account: account[0] ?? null,
      passkeys: passkeys,
      linkedAccounts: linkedAccounts,
      sessions: sessions,
      recoveryEmail: recoveryEmail[0] ?? null,
      billingAccount: billingAccount[0] ?? null,
      billingOrders: billingOrders,
      trials,
      profiles: profiles,
      domains: domains,
      shortLinks: shortLinks,
      shortLinkClicks: shortLinkClicks,
      profileAnalytics: profileAnalytics,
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
