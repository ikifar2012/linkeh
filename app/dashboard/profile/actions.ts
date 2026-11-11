"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { and, eq, exists } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { env } from "cloudflare:workers";
import { auth } from "@/lib/server/auth";
import { profileDocuments, profiles } from "@/db/schema";
import {
  defaultProfileDocument,
  MAX_PROFILE_BYTES,
  profileExceedsWriteLimit,
  migrateProfileDocument,
  safeMigrateProfileDocument,
  PROFILE_SIZE_ERROR,
  type ProfileDocument,
} from "@/lib/profile/schema";
import { getProfileEntitlements } from "@/lib/billing/entitlements";
import { validateUsername } from "@/lib/username";
import { isBasicTheme, sameTheme } from "@/lib/profile/theme";

const runtimeEnv = env as unknown as CloudflareEnv;
const db = drizzle(runtimeEnv.DB);

async function currentUser() {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user ?? null;
}

function styleKey(style: ProfileDocument["blocks"][number]["style"]): string {
  return JSON.stringify(Object.entries(style).sort(([left], [right]) => left.localeCompare(right)));
}

/** Free creators can change their links while retaining existing paid styling. */
function preservesCustomization(next: ProfileDocument, current: ProfileDocument): boolean {
  if (!sameTheme(next.theme, current.theme) && !isBasicTheme(next.theme)) return false;
  const existingStyles = new Map(current.blocks.map((block) => [block.id, styleKey(block.style)]));
  return next.blocks.every((block) => {
    const existingStyle = existingStyles.get(block.id);
    return existingStyle === undefined
      ? Object.keys(block.style).length === 0
      : styleKey(block.style) === existingStyle;
  });
}

function parseDraftOrDefault(value: string | undefined): ProfileDocument {
  try {
    return value ? migrateProfileDocument(JSON.parse(value)) : defaultProfileDocument;
  } catch {
    return defaultProfileDocument;
  }
}

export async function loadProfile(): Promise<{
  username: string;
  publishedUsername: string | null;
  document: ProfileDocument;
  revision: number;
  published: boolean;
  hasUnpublishedChanges: boolean;
  advancedCustomization: boolean;
  draftRecovery: { raw: string | null; canRestore: boolean; username: string } | null;
} | null> {
  const user = await currentUser();
  if (!user) return null;
  const [profile] = await db.select().from(profiles).where(eq(profiles.ownerId, user.id)).limit(1);
  if (!profile)
    return {
      username: "",
      publishedUsername: null,
      document: defaultProfileDocument,
      revision: 1,
      published: false,
      hasUnpublishedChanges: false,
      advancedCustomization: false,
      draftRecovery: null,
    };
  const entitlements = await getProfileEntitlements(db, profile.id);
  const [document] = await db
    .select()
    .from(profileDocuments)
    .where(eq(profileDocuments.profileId, profile.id))
    .limit(1);
  if (!document)
    return {
      username: profile.username,
      publishedUsername: null,
      document: defaultProfileDocument,
      revision: 1,
      published: false,
      hasUnpublishedChanges: false,
      advancedCustomization: entitlements.advancedThemes,
      draftRecovery: { raw: null, canRestore: false, username: profile.username },
    };
  let parsed = defaultProfileDocument;
  let draftRecovery: { raw: string | null; canRestore: boolean; username: string } | null = null;
  try {
    parsed = migrateProfileDocument(JSON.parse(document.draftJson));
  } catch {
    let canRestore = false;
    try {
      if (document.publishedJson) {
        const published = safeMigrateProfileDocument(JSON.parse(document.publishedJson));
        canRestore =
          published.success &&
          !profileExceedsWriteLimit(published.data) &&
          new TextEncoder().encode(document.publishedJson).byteLength <= MAX_PROFILE_BYTES;
      }
    } catch {
      // Keep the original draft available even when the published snapshot is damaged too.
    }
    draftRecovery = { raw: document.draftJson, canRestore, username: profile.username };
  }
  return {
    username: document.draftUsername ?? profile.username,
    publishedUsername: document.publishedJson !== null ? profile.username : null,
    document: parsed,
    revision: document.draftRevision,
    published: document.publishedJson !== null,
    hasUnpublishedChanges:
      document.publishedJson !== null && document.publishedRevision !== document.draftRevision,
    advancedCustomization: entitlements.advancedThemes,
    draftRecovery,
  };
}

export async function restorePublishedDraft(
  expectedRevision: number,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await currentUser();
  if (!user) return { ok: false, error: "Sign in to restore your draft." };
  if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 1)
    return { ok: false, error: "Invalid draft revision. Reload and try again." };
  const [profile] = await db.select().from(profiles).where(eq(profiles.ownerId, user.id)).limit(1);
  if (!profile || profile.status !== "active")
    return { ok: false, error: "An active profile is required to restore a draft." };
  const [doc] = await db
    .select()
    .from(profileDocuments)
    .where(eq(profileDocuments.profileId, profile.id))
    .limit(1);
  if (!doc?.publishedJson) return { ok: false, error: "No published version is available." };
  try {
    if (safeMigrateProfileDocument(JSON.parse(doc.draftJson)).success)
      return { ok: false, error: "Your draft is readable. Reload before making changes." };
  } catch {
    // A malformed draft is eligible for recovery.
  }
  try {
    const published = migrateProfileDocument(JSON.parse(doc.publishedJson));
    if (
      profileExceedsWriteLimit(published) ||
      new TextEncoder().encode(doc.publishedJson).byteLength > MAX_PROFILE_BYTES
    )
      return { ok: false, error: PROFILE_SIZE_ERROR };
  } catch {
    return { ok: false, error: "The published version could not be restored." };
  }
  const updated = await db
    .update(profileDocuments)
    .set({
      draftJson: doc.publishedJson,
      draftUsername: profile.username,
      draftRevision: expectedRevision + 1,
      publishedRevision: expectedRevision + 1,
      updatedAt: Date.now(),
    })
    .where(
      and(
        eq(profileDocuments.profileId, profile.id),
        eq(profileDocuments.draftRevision, expectedRevision),
        eq(profileDocuments.publishedJson, doc.publishedJson),
        exists(
          db
            .select({ id: profiles.id })
            .from(profiles)
            .where(
              and(
                eq(profiles.id, profile.id),
                eq(profiles.status, "active"),
                eq(profiles.username, profile.username),
              ),
            ),
        ),
      ),
    )
    .returning({ id: profileDocuments.profileId });
  if (!updated.length)
    return { ok: false, error: "Your profile changed in another session. Reload and try again." };
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/profile");
  return { ok: true };
}

export async function validateImportedProfile(
  input: unknown,
): Promise<{ ok: true; document: ProfileDocument } | { ok: false; error: string }> {
  const parsed = safeMigrateProfileDocument(input);
  if (!parsed.success)
    return {
      ok: false,
      error: parsed.error,
    };
  const user = await currentUser();
  if (!user) return { ok: false, error: "Sign in before importing a profile." };
  const [profile] = await db.select().from(profiles).where(eq(profiles.ownerId, user.id)).limit(1);
  const entitlements = profile ? await getProfileEntitlements(db, profile.id) : null;
  if (!entitlements?.advancedThemes) {
    const [draft] = profile
      ? await db
          .select({ draftJson: profileDocuments.draftJson })
          .from(profileDocuments)
          .where(eq(profileDocuments.profileId, profile.id))
          .limit(1)
      : [];
    if (!preservesCustomization(parsed.data, parseDraftOrDefault(draft?.draftJson)))
      return {
        ok: false,
        error: "Advanced themes and block styling require an active Pro plan.",
      };
  }
  return { ok: true, document: parsed.data };
}

export async function saveProfile(input: {
  username: string;
  document: unknown;
  revision: number;
}): Promise<{ ok: true; revision: number } | { ok: false; error: string }> {
  const user = await currentUser();
  if (!user) return { ok: false, error: "Sign in to save your profile." };
  const usernameResult = validateUsername(input.username);
  if (!usernameResult.ok) return { ok: false, error: usernameResult.error };
  const parsed = safeMigrateProfileDocument(input.document);
  if (!parsed.success)
    return {
      ok: false,
      error: parsed.error,
    };
  if (profileExceedsWriteLimit(parsed.data)) return { ok: false, error: PROFILE_SIZE_ERROR };
  if (!Number.isSafeInteger(input.revision) || input.revision < 1)
    return { ok: false, error: "Invalid draft revision. Reload and try again." };

  const [existingOwner] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.ownerId, user.id))
    .limit(1);
  const now = Date.now();
  if (!existingOwner) {
    if (!preservesCustomization(parsed.data, defaultProfileDocument))
      return {
        ok: false,
        error: "Advanced themes and block styling require an active Pro plan.",
      };
    const [existingName] = await db
      .select({ id: profiles.id })
      .from(profiles)
      .where(eq(profiles.username, usernameResult.username))
      .limit(1);
    if (existingName) return { ok: false, error: "That username is already taken." };
    const profileId = crypto.randomUUID();
    try {
      await db.batch([
        db.insert(profiles).values({
          id: profileId,
          ownerId: user.id,
          username: usernameResult.username,
          createdAt: now,
          updatedAt: now,
        }),
        db.insert(profileDocuments).values({
          profileId,
          draftJson: JSON.stringify(parsed.data),
          draftUsername: usernameResult.username,
          draftRevision: 1,
          updatedAt: now,
        }),
      ]);
    } catch {
      return {
        ok: false,
        error: "Could not create profile. The username may have just been claimed.",
      };
    }
    return { ok: true, revision: 1 };
  }

  const [nameOwner] = await db
    .select({ id: profiles.id })
    .from(profiles)
    .where(eq(profiles.username, usernameResult.username))
    .limit(1);
  if (nameOwner && nameOwner.id !== existingOwner.id)
    return { ok: false, error: "That username is already taken." };
  const [doc] = await db
    .select()
    .from(profileDocuments)
    .where(eq(profileDocuments.profileId, existingOwner.id))
    .limit(1);
  if (!doc) return { ok: false, error: "Profile document is missing. Reload and try again." };
  const encoder = new TextEncoder();
  if (
    encoder.encode(JSON.stringify(parsed.data)).byteLength +
      encoder.encode(doc.publishedJson ?? "").byteLength >
    1_950_000
  )
    return {
      ok: false,
      error:
        "Your saved and published pages are too large to store together. Shorten your draft and try again.",
    };
  const entitlements = await getProfileEntitlements(db, existingOwner.id);
  if (
    !entitlements.advancedThemes &&
    !preservesCustomization(parsed.data, parseDraftOrDefault(doc.draftJson))
  )
    return {
      ok: false,
      error: "Advanced themes and block styling require an active Pro plan.",
    };
  if (doc.draftRevision !== input.revision)
    return { ok: false, error: "This draft changed in another session. Reload before saving." };
  const nextRevision = input.revision + 1;
  try {
    const updatedDocument = await db
      .update(profileDocuments)
      .set({
        draftJson: JSON.stringify(parsed.data),
        draftUsername: usernameResult.username,
        draftRevision: nextRevision,
        updatedAt: now,
      })
      .where(
        and(
          eq(profileDocuments.profileId, existingOwner.id),
          eq(profileDocuments.draftRevision, input.revision),
        ),
      )
      .returning({ profileId: profileDocuments.profileId });
    if (!updatedDocument.length)
      return { ok: false, error: "This draft changed in another session. Reload before saving." };
  } catch {
    const [claimed] = await db
      .select({ id: profiles.id })
      .from(profiles)
      .where(eq(profiles.username, usernameResult.username))
      .limit(1);
    if (claimed && claimed.id !== existingOwner.id)
      return { ok: false, error: "That username is already taken." };
    return { ok: false, error: "Could not save your changes. Try again." };
  }
  return { ok: true, revision: nextRevision };
}

export async function publishProfile(
  expectedRevision: number,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await currentUser();
  if (!user) return { ok: false, error: "Sign in to publish your profile." };
  if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 1)
    return { ok: false, error: "Invalid draft revision. Reload and try again." };
  const [profile] = await db.select().from(profiles).where(eq(profiles.ownerId, user.id)).limit(1);
  if (!profile || profile.status !== "active")
    return { ok: false, error: "Create an active profile before publishing." };
  const [doc] = await db
    .select()
    .from(profileDocuments)
    .where(eq(profileDocuments.profileId, profile.id))
    .limit(1);
  if (!doc) return { ok: false, error: "Save your draft before publishing." };
  if (doc.draftRevision !== expectedRevision)
    return { ok: false, error: "This draft changed in another session. Reload before publishing." };
  let draft: unknown;
  try {
    draft = JSON.parse(doc.draftJson);
  } catch {
    return {
      ok: false,
      error: "Your draft is damaged. Import a valid profile JSON file before publishing.",
    };
  }
  const parsed = safeMigrateProfileDocument(draft);
  if (!parsed.success)
    return { ok: false, error: "Your draft is invalid. Fix it before publishing." };
  if (profileExceedsWriteLimit(parsed.data)) return { ok: false, error: PROFILE_SIZE_ERROR };
  const entitlements = await getProfileEntitlements(db, profile.id);
  if (
    !entitlements.advancedThemes &&
    !preservesCustomization(parsed.data, parseDraftOrDefault(doc.publishedJson ?? undefined))
  )
    return {
      ok: false,
      error: "Publishing advanced themes and block styling requires an active Pro plan.",
    };
  const draftUsername = doc.draftUsername ?? profile.username;
  try {
    const [updatedProfile, updatedDocument] = await db.batch([
      db
        .update(profiles)
        .set({ username: draftUsername, updatedAt: Date.now() })
        .where(
          and(
            eq(profiles.id, profile.id),
            eq(profiles.status, "active"),
            exists(
              db
                .select({ id: profileDocuments.profileId })
                .from(profileDocuments)
                .where(
                  and(
                    eq(profileDocuments.profileId, profile.id),
                    eq(profileDocuments.draftRevision, expectedRevision),
                  ),
                ),
            ),
          ),
        )
        .returning({ id: profiles.id }),
      db
        .update(profileDocuments)
        .set({
          publishedJson: JSON.stringify(parsed.data),
          publishedRevision: doc.draftRevision,
          publishedAt: Date.now(),
        })
        .where(
          and(
            eq(profileDocuments.profileId, profile.id),
            eq(profileDocuments.draftRevision, expectedRevision),
            exists(
              db
                .select({ id: profiles.id })
                .from(profiles)
                .where(and(eq(profiles.id, profile.id), eq(profiles.status, "active"))),
            ),
          ),
        )
        .returning({ publishedRevision: profileDocuments.publishedRevision }),
    ]);
    if (!updatedProfile.length || updatedDocument[0]?.publishedRevision !== doc.draftRevision)
      return { ok: false, error: "Your draft changed while publishing. Reload and try again." };
  } catch {
    const [claimed] = await db
      .select({ id: profiles.id })
      .from(profiles)
      .where(eq(profiles.username, draftUsername))
      .limit(1);
    if (claimed && claimed.id !== profile.id)
      return { ok: false, error: "That username was claimed. Choose another before publishing." };
    return { ok: false, error: "Could not publish your page. Try again." };
  }
  revalidatePath(`/${profile.username}`);
  if (profile.username !== draftUsername) revalidatePath(`/${draftUsername}`);
  return { ok: true };
}
