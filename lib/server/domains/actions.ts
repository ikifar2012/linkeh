import {
  ownedProfileExists,
  writableProfile,
  writableProfileExists,
} from "@/lib/server/profile/ownership";
import { requestSession } from "@/lib/server/account/request-session";
import { revalidatePath } from "next/cache";
import { validateUsername } from "@/lib/username";
import { and, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { env } from "cloudflare:workers";
import { customDomains, profileDocuments, profiles } from "@/db/schema";
import { domainClient } from "@/lib/server/domains/domain-client";
import { hasPaidAccess, profileHasPaidAccess } from "@/lib/server/billing/paid-access";
import { accessibleSetupDomain, domainSetupError } from "@/lib/server/domains/domain-access";
import { ownershipRecordExists } from "@/lib/server/domains/ownership-record";
import { domainConnectConfigured, ownershipConnectUrl } from "@/lib/server/domains/connect";
import { getOwnedProfile, getSelectedProfile } from "@/lib/server/profile/selection";
import { recoverySetupRequired } from "@/lib/server/recovery/requirement";

const runtimeEnv = env as unknown as CloudflareEnv;
const db = drizzle(runtimeEnv.DB);
const reservedHosts = new Set([
  "linkeh.ca",
  "www.linkeh.ca",
  "app.linkeh.ca",
  "media.linkeh.ca",
  "api.linkeh.ca",
  "setup.linkeh.ca",
]);

/** Accept a bare hostname only; normalize IDNs and trailing dots to their ASCII form. */
function normalizeCustomHostname(input: string): string | null {
  const candidate = input.trim().toLowerCase().replace(/\.$/, "");
  if (!candidate || candidate.length > 253 || /[\s/:?#@\\]/.test(candidate)) return null;
  let hostname: string;
  try {
    hostname = new URL(`https://${candidate}`).hostname.toLowerCase().replace(/\.$/, "");
  } catch {
    return null;
  }
  if (hostname.length > 253 || !hostname.includes(".")) return null;
  if (reservedHosts.has(hostname) || hostname === "localhost" || hostname.endsWith(".localhost"))
    return null;
  if (hostname === "linkeh.ca" || hostname.endsWith(".linkeh.ca")) return null;
  const labels = hostname.split(".");
  if (
    labels.some(
      (label) =>
        label.length < 1 || label.length > 63 || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label),
    )
  )
    return null;
  const tld = labels.at(-1) ?? "";
  if (!/^[a-z]{2,63}$/.test(tld)) return null;
  return hostname;
}

async function ownedProfile(profileId?: string) {
  const session = await requestSession();
  if (!session?.user) return null;
  return profileId
    ? getOwnedProfile(session.user.id, profileId)
    : getSelectedProfile(session.user.id);
}

export async function listCustomDomains(options: { includeProviderDetails?: boolean } = {}) {
  const profile = await ownedProfile();
  if (!profile)
    return { ok: false as const, error: "Create a profile and sign in to manage domains." };
  const [rows, canAdd] = await Promise.all([
    db
      .select()
      .from(customDomains)
      .where(
        and(
          eq(customDomains.profileId, profile.id),
          ownedProfileExists(profile.ownerId, profile.id),
        ),
      ),
    hasPaidAccess(profile.ownerId),
  ]);
  let initialDetails: {
    status: Awaited<ReturnType<ReturnType<typeof domainClient>["get"]>>["status"];
    records: Awaited<ReturnType<ReturnType<typeof domainClient>["get"]>>["records"];
    issues: Awaited<ReturnType<ReturnType<typeof domainClient>["get"]>>["issues"];
    certificate: Awaited<
      ReturnType<ReturnType<typeof domainClient>["get"]>
    >["certificate"]["status"];
  } | null = null;
  let providerDetailsError: string | null = null;
  const domainWithProviderDetails = rows[0];
  const includeDetails = canAdd && options?.includeProviderDetails === true;
  const setupError = includeDetails
    ? domainWithProviderDetails?.status === "disabled"
      ? "This domain is disabled."
      : await domainSetupError(profile)
    : null;
  if (domainWithProviderDetails && includeDetails && !setupError) {
    try {
      const client = domainClient();
      const request = { signal: AbortSignal.timeout(8000) };
      // Page loads are read-only. Legacy pending hostnames are provisioned
      // by the verified refresh action after the owner publishes the TXT record.
      const domain = await client.get(domainWithProviderDetails.hostname, request);
      initialDetails = {
        status: domain.status,
        records: domain.records,
        issues: domain.issues,
        certificate: domain.certificate.status,
      };
    } catch {
      providerDetailsError = domainWithProviderDetails.verifiedAt
        ? "Could not load provider records. Reload to try again."
        : "Provider records are unavailable. Add the records below, then check verification.";
    }
  }
  return {
    ok: true as const,
    profileId: profile.id,
    domainConnectAvailable: domainConnectConfigured(),
    cnameTarget: runtimeEnv.CLOUDFLARE_CNAME_TARGET?.trim().replace(/\.$/, "") || null,
    initialDetails,
    providerDetailsError,
    setupError,
    canAdd,
    profileActive: profile.status === "active",
    domains: rows.map((row) => ({
      id: row.id,
      hostname: row.hostname,
      status: row.status,
      verified: row.verifiedAt !== null,
      createdAt: row.createdAt,
      verificationTxt: `linkeh-verify=${row.id}`,
    })),
  };
}

export async function addCustomDomain(input: string, profileId: string) {
  const profile = profileId ? await ownedProfile(profileId) : null;
  if (!profile)
    return { ok: false as const, error: "Create a profile and sign in to manage domains." };
  return addCustomDomainForProfile(input, profile);
}

export async function addCustomDomainForUser(userId: string, input: string, profileId: string) {
  const profile = await getOwnedProfile(userId, profileId);
  if (!profile)
    return { ok: false as const, error: "Create a profile and sign in to manage domains." };
  return addCustomDomainForProfile(input, profile);
}

async function addCustomDomainForProfile(input: string, profile: typeof profiles.$inferSelect) {
  const denied = await domainSetupError(profile);
  if (denied) return { ok: false as const, error: denied };
  const hostname = normalizeCustomHostname(input);
  if (!hostname)
    return {
      ok: false as const,
      error: "Enter a valid public domain hostname, such as example.com.",
    };
  const [existingForProfile] = await db
    .select({ id: customDomains.id })
    .from(customDomains)
    .where(eq(customDomains.profileId, profile.id))
    .limit(1);
  if (existingForProfile)
    return {
      ok: false as const,
      error: "This profile already has a custom domain. Remove it before adding another.",
    };
  const id = crypto.randomUUID();
  try {
    const [created] = await db
      .insert(customDomains)
      .select(
        db
          .select({
            id: sql<string>`${id}`.as("id"),
            profileId: profiles.id,
            hostname: sql<string>`${hostname}`.as("hostname"),
            verifiedAt: sql<null>`null`.as("verifiedAt"),
            status: sql<"pending">`'pending'`.as("status"),
            createdAt: sql<number>`${Date.now()}`.as("createdAt"),
          })
          .from(profiles)
          .where(and(writableProfile(profile.ownerId, profile.id), profileHasPaidAccess())),
      )
      .returning({ id: customDomains.id });
    if (!created) return { ok: false as const, error: "Domain setup is unavailable." };
  } catch {
    return {
      ok: false as const,
      error: "That domain is already registered or could not be added.",
    };
  }
  let providerDetails: {
    status: Awaited<ReturnType<ReturnType<typeof domainClient>["add"]>>["status"];
    records: Awaited<ReturnType<ReturnType<typeof domainClient>["add"]>>["records"];
    issues: Awaited<ReturnType<ReturnType<typeof domainClient>["add"]>>["issues"];
    certificate: Awaited<
      ReturnType<ReturnType<typeof domainClient>["add"]>
    >["certificate"]["status"];
  };
  try {
    // Provision the pending Cloudflare hostname now so its certificate TXT records are
    // available with the Linkeh ownership and CNAME records in the initial setup step.
    const domain = await domainClient().add(hostname, { signal: AbortSignal.timeout(8000) });
    providerDetails = {
      status: domain.status,
      records: domain.records,
      issues: domain.issues,
      certificate: domain.certificate.status,
    };
  } catch (error) {
    console.error("Could not prepare custom domain DNS records", error);
    await db
      .delete(customDomains)
      .where(
        and(
          eq(customDomains.id, id),
          eq(customDomains.profileId, profile.id),
          ownedProfileExists(profile.ownerId, profile.id),
        ),
      );
    return {
      ok: false as const,
      error: "Couldn’t prepare the complete DNS record list right now. Please try again shortly.",
    };
  }
  return {
    ok: true as const,
    domain: { id, hostname, status: "pending" as const, verificationTxt: `linkeh-verify=${id}` },
    providerDetails,
  };
}

export async function removeCustomDomain(domainId: string, profileId: string) {
  const profile = profileId ? await ownedProfile(profileId) : null;
  if (!profile)
    return { ok: false as const, error: "Create a profile and sign in to manage domains." };
  return removeCustomDomainForProfile(domainId, profile);
}

export async function removeCustomDomainForUser(
  userId: string,
  domainId: string,
  profileId: string,
) {
  const profile = await getOwnedProfile(userId, profileId);
  if (!profile)
    return { ok: false as const, error: "Create a profile and sign in to manage domains." };
  return removeCustomDomainForProfile(domainId, profile);
}

async function removeCustomDomainForProfile(
  domainId: string,
  profile: typeof profiles.$inferSelect,
) {
  if (!/^[0-9a-f-]{36}$/i.test(domainId)) return { ok: false as const, error: "Invalid domain." };
  const [domain] = await db
    .select()
    .from(customDomains)
    .where(
      and(
        eq(customDomains.id, domainId),
        eq(customDomains.profileId, profile.id),
        ownedProfileExists(profile.ownerId, profile.id),
      ),
    )
    .limit(1);
  if (!domain) return { ok: false as const, error: "Domain not found." };
  try {
    await domainClient().remove(domain.hostname);
  } catch {
    if (domain.verifiedAt) {
      return { ok: false as const, error: "Could not disconnect this domain. Please try again." };
    }
  }
  const removed = await db
    .delete(customDomains)
    .where(
      and(
        eq(customDomains.id, domainId),
        eq(customDomains.profileId, profile.id),
        ownedProfileExists(profile.ownerId, profile.id),
      ),
    )
    .returning({ id: customDomains.id });
  if (!removed.length) return { ok: false as const, error: "Domain not found." };
  return { ok: true as const };
}

export async function connectDomainDns(domainId: string, profileId: string) {
  const profile = profileId ? await ownedProfile(profileId) : null;
  if (!profile) return { ok: false as const, error: "Custom domains are unavailable." };
  return connectDomainDnsForProfile(domainId, profile);
}

export async function connectDomainDnsForUser(userId: string, domainId: string, profileId: string) {
  const profile = await getOwnedProfile(userId, profileId);
  if (!profile) return { ok: false as const, error: "Custom domains are unavailable." };
  return connectDomainDnsForProfile(domainId, profile);
}

async function connectDomainDnsForProfile(domainId: string, profile: typeof profiles.$inferSelect) {
  const denied = await domainSetupError(profile);
  if (denied) return { ok: false as const, error: denied };
  const [row] = await db
    .select()
    .from(customDomains)
    .where(accessibleSetupDomain(profile, domainId))
    .limit(1);
  if (!row || row.verifiedAt)
    return { ok: false as const, error: "Domain not found or already verified." };
  try {
    const url = await ownershipConnectUrl(row.hostname, row.id);
    return url
      ? { ok: true as const, url }
      : {
          ok: false as const,
          error: "Automatic setup isn’t available for this domain yet. Use the DNS record below.",
        };
  } catch {
    return {
      ok: false as const,
      error: "Automatic setup isn’t available right now. Use the DNS record below.",
    };
  }
}

/** Re-check DNS and provider state on demand; a redirect is never proof of ownership. */
export async function refreshCustomDomain(domainId: string, profileId: string) {
  const profile = profileId ? await ownedProfile(profileId) : null;
  if (!profile) return { ok: false as const, error: "Sign in and create a page first." };
  return refreshCustomDomainForProfile(domainId, profile);
}

/** Background check while setup is open: picks up records Cloudflare issues in stages without failing on missing DNS. */
export async function pollCustomDomain(domainId: string, profileId: string) {
  const profile = profileId ? await ownedProfile(profileId) : null;
  if (!profile) return { ok: false as const, error: "Sign in and create a page first." };
  const denied = await domainSetupError(profile);
  if (denied) return { ok: false as const, error: denied };
  const [row] = await db
    .select()
    .from(customDomains)
    .where(accessibleSetupDomain(profile, domainId))
    .limit(1);
  if (!row) return { ok: false as const, error: "Domain not found." };
  try {
    if (row.verifiedAt || (await ownershipRecordExists(row.hostname, row.id))) {
      const refreshed = await refreshCustomDomainForProfile(domainId, profile);
      return refreshed.ok ? { ...refreshed, verified: true as const } : refreshed;
    }
    const domain = await domainClient().get(row.hostname, { signal: AbortSignal.timeout(8000) });
    return {
      ok: true as const,
      verified: false as const,
      domain: {
        status: domain.status,
        records: domain.records,
        issues: domain.issues,
        certificate: domain.certificate.status,
      },
    };
  } catch {
    return { ok: false as const, error: "We couldn’t check your domain right now." };
  }
}

export async function refreshCustomDomainForUser(
  userId: string,
  domainId: string,
  profileId: string,
) {
  const profile = await getOwnedProfile(userId, profileId);
  if (!profile) return { ok: false as const, error: "Sign in and create a page first." };
  return refreshCustomDomainForProfile(domainId, profile);
}

async function refreshCustomDomainForProfile(
  domainId: string,
  profile: typeof profiles.$inferSelect,
) {
  const denied = await domainSetupError(profile);
  if (denied) return { ok: false as const, error: denied };
  const [row] = await db
    .select()
    .from(customDomains)
    .where(accessibleSetupDomain(profile, domainId))
    .limit(1);
  if (!row) return { ok: false as const, error: "Domain not found." };
  try {
    if (!row.verifiedAt) {
      if (!(await ownershipRecordExists(row.hostname, row.id)))
        return {
          ok: false as const,
          error:
            "We couldn’t find your verification record yet. Check the name and value, then try again.",
        };
      // Persist ownership before provisioning so retries and removal can reconcile an interrupted request.
      const [verified] = await db
        .update(customDomains)
        .set({ verifiedAt: Date.now() })
        .where(accessibleSetupDomain(profile, row.id))
        .returning({ id: customDomains.id });
      if (!verified) return { ok: false as const, error: "Domain setup is no longer available." };
    }
    const client = domainClient();
    await client.add(row.hostname);
    const domain = await client.refresh(row.hostname);
    const [updated] = await db
      .update(customDomains)
      .set({ status: domain.status === "active" ? "active" : "pending" })
      .where(accessibleSetupDomain(profile, row.id))
      .returning({ id: customDomains.id });
    if (!updated) return { ok: false as const, error: "Domain setup is no longer available." };
    revalidatePath("/dashboard");
    return {
      ok: true as const,
      domain: {
        status: domain.status,
        records: domain.records,
        issues: domain.issues,
        certificate: domain.certificate.status,
      },
    };
  } catch (error) {
    console.error("Domain refresh failed", error);
    return {
      ok: false as const,
      error: "We couldn’t check your domain right now. Please try again shortly.",
    };
  }
}

export async function saveLinkehAddress(input: string, revision: number, profileId: string) {
  const profile = profileId ? await ownedProfile(profileId) : null;
  if (!profile) return { ok: false as const, error: "Sign in and create a page first." };
  if (await recoverySetupRequired(profile.ownerId))
    return { ok: false as const, error: "Verify your recovery email before making changes." };
  const candidate = validateUsername(input);
  if (!candidate.ok) return { ok: false as const, error: candidate.error };
  if (!Number.isSafeInteger(revision) || revision < 1)
    return { ok: false as const, error: "Reload before changing your address." };
  const [owner] = await db
    .select({ id: profiles.id })
    .from(profiles)
    .where(eq(profiles.username, candidate.username))
    .limit(1);
  if (owner && owner.id !== profile.id)
    return { ok: false as const, error: "That username is already taken." };
  const updated = await db
    .update(profileDocuments)
    .set({
      draftUsername: candidate.username,
      draftRevision: revision + 1,
      updatedAt: Date.now(),
    })
    .where(
      and(
        eq(profileDocuments.profileId, profile.id),
        eq(profileDocuments.draftRevision, revision),
        writableProfileExists(profile.ownerId, profile.id),
      ),
    )
    .returning({ id: profileDocuments.profileId });
  if (!updated.length)
    return {
      ok: false as const,
      error: "Your draft changed in another session. Reload before saving.",
    };
  revalidatePath("/dashboard");
  return { ok: true as const, username: candidate.username, revision: revision + 1 };
}
