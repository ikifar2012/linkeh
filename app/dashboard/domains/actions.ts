"use server";

import { revalidatePath } from "next/cache";
import { validateUsername } from "@/lib/username";
import { headers } from "next/headers";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { env } from "cloudflare:workers";
import { customDomains, profileDocuments, profiles } from "@/db/schema";
import { auth } from "@/lib/server/auth";

const runtimeEnv = env as unknown as CloudflareEnv;
const db = drizzle(runtimeEnv.DB);
const reservedHosts = new Set([
  "linkeh.ca",
  "www.linkeh.ca",
  "app.linkeh.ca",
  "media.linkeh.ca",
  "api.linkeh.ca",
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

async function ownedProfile() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return null;
  const [profile] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.ownerId, session.user.id))
    .limit(1);
  return profile ?? null;
}

export async function listCustomDomains() {
  const profile = await ownedProfile();
  if (!profile)
    return { ok: false as const, error: "Create a profile and sign in to manage domains." };
  const rows = await db.select().from(customDomains).where(eq(customDomains.profileId, profile.id));
  return {
    ok: true as const,
    canAdd: true,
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

export async function addCustomDomain(input: string) {
  const profile = await ownedProfile();
  if (!profile)
    return { ok: false as const, error: "Create a profile and sign in to manage domains." };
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
    await db
      .insert(customDomains)
      .values({ id, profileId: profile.id, hostname, status: "pending", createdAt: Date.now() });
  } catch {
    return {
      ok: false as const,
      error: "That domain is already registered or could not be added.",
    };
  }
  return {
    ok: true as const,
    domain: { id, hostname, status: "pending" as const, verificationTxt: `linkeh-verify=${id}` },
    instructions:
      "Add the TXT record at _linkeh-verification.<domain>. Domain verification and Cloudflare for SaaS routing must be completed by an operator before this domain serves a profile.",
  };
}

export async function removeCustomDomain(domainId: string) {
  const profile = await ownedProfile();
  if (!profile)
    return { ok: false as const, error: "Create a profile and sign in to manage domains." };
  if (!/^[0-9a-f-]{36}$/i.test(domainId)) return { ok: false as const, error: "Invalid domain." };
  const removed = await db
    .delete(customDomains)
    .where(and(eq(customDomains.id, domainId), eq(customDomains.profileId, profile.id)))
    .returning({ id: customDomains.id });
  if (!removed.length) return { ok: false as const, error: "Domain not found." };
  return { ok: true as const };
}

export async function saveLinkehAddress(input: string, revision: number) {
  const profile = await ownedProfile();
  if (!profile) return { ok: false as const, error: "Sign in and create a page first." };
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
      and(eq(profileDocuments.profileId, profile.id), eq(profileDocuments.draftRevision, revision)),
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
