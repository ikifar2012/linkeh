import { ownedProfileExists, writableProfile, writableProfileExists } from "./ownership";
import { requestSession } from "@/lib/server/account/request-session";
import { redirect } from "next/navigation";
import { recoverySetupRequired } from "@/lib/server/recovery/requirement";
import { revalidatePath } from "next/cache";
import { and, eq, exists, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { env } from "cloudflare:workers";
import { getSelectedProfile } from "@/lib/server/profile/selection";
import { profileDocuments, profiles } from "@/db/schema";
import {
  defaultProfileDocument,
  MAX_PROFILE_BYTES,
  profileExceedsWriteLimit,
  migrateProfileDocument,
  safeMigrateProfileDocument,
  serializeProfileDocument,
  PROFILE_SIZE_ERROR,
  type ProfileDocument,
} from "@/lib/profile/schema";
import { validateUsername } from "@/lib/username";

const runtimeEnv = env as unknown as CloudflareEnv;
const db = drizzle(runtimeEnv.DB);

async function currentUser(requireRecovery = true) {
  const session = await requestSession();
  if (session?.user && requireRecovery && (await recoverySetupRequired(session.user.id)))
    redirect("/recovery/setup?next=%2Fdashboard%2Fprofile");
  return session?.user ?? null;
}

export async function loadProfile(): Promise<{
  profileId: string | null;
  username: string;
  publishedUsername: string | null;
  document: ProfileDocument;
  revision: number;
  published: boolean;
  hasUnpublishedChanges: boolean;
  advancedCustomization: boolean;
  draftRecovery: { raw: string | null; canRestore: boolean; username: string } | null;
} | null> {
  const user = await currentUser(false);
  if (!user) return null;
  const profile = await getSelectedProfile(user.id);
  if (!profile)
    return {
      profileId: null,
      username: "",
      publishedUsername: null,
      document: defaultProfileDocument,
      revision: 1,
      published: false,
      hasUnpublishedChanges: false,
      advancedCustomization: false,
      draftRecovery: null,
    };
  const [document] = await db
    .select({
      draftJson: profileDocuments.draftJson,
      draftUsername: profileDocuments.draftUsername,
      draftRevision: profileDocuments.draftRevision,
      publishedRevision: profileDocuments.publishedRevision,
      published: sql<number>`${profileDocuments.publishedJson} is not null`,
    })
    .from(profileDocuments)
    .where(and(eq(profileDocuments.profileId, profile.id), ownedProfileExists(user.id, profile.id)))
    .limit(1);
  if (!document)
    return {
      profileId: profile.id,
      username: profile.username,
      publishedUsername: null,
      document: defaultProfileDocument,
      revision: 1,
      published: false,
      hasUnpublishedChanges: false,
      advancedCustomization: true,
      draftRecovery: { raw: null, canRestore: false, username: profile.username },
    };
  let parsed = defaultProfileDocument;
  let draftRecovery: { raw: string | null; canRestore: boolean; username: string } | null = null;
  try {
    parsed = migrateProfileDocument(JSON.parse(document.draftJson));
  } catch {
    let canRestore = false;
    try {
      const [snapshot] = await db
        .select({ publishedJson: profileDocuments.publishedJson })
        .from(profileDocuments)
        .where(
          and(eq(profileDocuments.profileId, profile.id), ownedProfileExists(user.id, profile.id)),
        )
        .limit(1);
      if (snapshot?.publishedJson) {
        const published = safeMigrateProfileDocument(JSON.parse(snapshot.publishedJson));
        canRestore =
          published.success &&
          !profileExceedsWriteLimit(published.data) &&
          new TextEncoder().encode(snapshot.publishedJson).byteLength <= MAX_PROFILE_BYTES;
      }
    } catch {
      // Keep the original draft available even when the published snapshot is damaged too.
    }
    draftRecovery = { raw: document.draftJson, canRestore, username: profile.username };
  }
  return {
    profileId: profile.id,
    username: document.draftUsername ?? profile.username,
    publishedUsername: Boolean(document.published) ? profile.username : null,
    document: parsed,
    revision: document.draftRevision,
    published: Boolean(document.published),
    hasUnpublishedChanges:
      Boolean(document.published) && document.publishedRevision !== document.draftRevision,
    advancedCustomization: true,
    draftRecovery,
  };
}

export async function restorePublishedDraft(
  profileId: string,
  expectedRevision: number,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await currentUser();
  if (!user) return { ok: false, error: "Sign in to restore your draft." };
  return restorePublishedDraftForUser(user.id, profileId, expectedRevision);
}

export async function restorePublishedDraftForUser(
  userId: string,
  profileId: string,
  expectedRevision: number,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (await recoverySetupRequired(userId))
    return { ok: false, error: "Verify your recovery email before restoring a draft." };
  if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 1)
    return { ok: false, error: "Invalid draft revision. Reload and try again." };
  const [profile] = await db
    .select()
    .from(profiles)
    .where(and(eq(profiles.id, profileId), eq(profiles.ownerId, userId)))
    .limit(1);
  if (!profile || profile.status !== "active")
    return { ok: false, error: "An active profile is required to restore a draft." };
  const [doc] = await db
    .select()
    .from(profileDocuments)
    .where(and(eq(profileDocuments.profileId, profile.id), ownedProfileExists(userId, profile.id)))
    .limit(1);
  if (!doc?.publishedJson) return { ok: false, error: "No published version is available." };
  try {
    if (safeMigrateProfileDocument(JSON.parse(doc.draftJson)).success)
      return { ok: false, error: "Your draft is readable. Reload before making changes." };
  } catch {
    // A malformed draft is eligible for recovery.
  }
  let restoredJson: string;
  try {
    const published = migrateProfileDocument(JSON.parse(doc.publishedJson));
    restoredJson = serializeProfileDocument(published);
    if (
      new TextEncoder().encode(restoredJson).byteLength > MAX_PROFILE_BYTES ||
      new TextEncoder().encode(doc.publishedJson).byteLength > MAX_PROFILE_BYTES
    )
      return { ok: false, error: PROFILE_SIZE_ERROR };
  } catch {
    return { ok: false, error: "The published version could not be restored." };
  }
  const updated = await db
    .update(profileDocuments)
    .set({
      draftJson: restoredJson,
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
        writableProfileExists(userId, profile.id, eq(profiles.username, profile.username)),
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
  return { ok: true, document: parsed.data };
}

type SaveProfileInput = {
  profileId: string | null;
  username: string;
  document: unknown;
  revision: number;
};
type SaveProfileResult =
  { ok: true; revision: number; profileId: string } | { ok: false; error: string };

export async function saveProfile(input: SaveProfileInput): Promise<SaveProfileResult> {
  const user = await currentUser();
  if (!user) return { ok: false, error: "Sign in to save your profile." };
  return saveProfileForUser(user.id, input);
}

export async function saveProfileForUser(
  userId: string,
  input: SaveProfileInput,
): Promise<SaveProfileResult> {
  const usernameResult = validateUsername(input.username);
  if (!usernameResult.ok) return { ok: false, error: usernameResult.error };
  const parsed = safeMigrateProfileDocument(input.document);
  if (!parsed.success)
    return {
      ok: false,
      error: parsed.error,
    };
  const draftJson = serializeProfileDocument(parsed.data);
  const draftBytes = new TextEncoder().encode(draftJson).byteLength;
  if (draftBytes > MAX_PROFILE_BYTES) return { ok: false, error: PROFILE_SIZE_ERROR };
  if (!Number.isSafeInteger(input.revision) || input.revision < 1)
    return { ok: false, error: "Invalid draft revision. Reload and try again." };

  const [existingOwner] = input.profileId
    ? await db
        .select({
          id: profiles.id,
          draftRevision: profileDocuments.draftRevision,
          publishedBytes: sql<number>`coalesce(length(cast(${profileDocuments.publishedJson} as blob)), 0)`,
          nameTaken: sql<number>`exists(select 1 from profiles as claimed where claimed.username = ${usernameResult.username} and claimed.id <> ${profiles.id})`,
        })
        .from(profiles)
        .leftJoin(profileDocuments, eq(profileDocuments.profileId, profiles.id))
        .where(and(eq(profiles.id, input.profileId), eq(profiles.ownerId, userId)))
        .limit(1)
    : [];
  if (input.profileId && !existingOwner)
    return { ok: false, error: "Page not found. Reload and try again." };
  const now = Date.now();
  if (!existingOwner) {
    const [anyProfile] = await db
      .select({ id: profiles.id })
      .from(profiles)
      .where(eq(profiles.ownerId, userId))
      .limit(1);
    if (anyProfile) return { ok: false, error: "Your pages changed. Reload and try again." };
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
          ownerId: userId,
          username: usernameResult.username,
          createdAt: now,
          updatedAt: now,
        }),
        db.insert(profileDocuments).values({
          profileId,
          draftJson,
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
    return { ok: true, revision: 1, profileId };
  }

  if (existingOwner.nameTaken) return { ok: false, error: "That username is already taken." };
  if (existingOwner.draftRevision === null)
    return { ok: false, error: "Profile document is missing. Reload and try again." };
  if (draftBytes + existingOwner.publishedBytes > 1_950_000)
    return {
      ok: false,
      error:
        "Your saved and published pages are too large to store together. Shorten your draft and try again.",
    };
  if (existingOwner.draftRevision !== input.revision)
    return { ok: false, error: "This draft changed in another session. Reload before saving." };
  const nextRevision = input.revision + 1;
  try {
    const updatedDocument = await db
      .update(profileDocuments)
      .set({
        draftJson,
        draftUsername: usernameResult.username,
        draftRevision: nextRevision,
        updatedAt: now,
      })
      .where(
        and(
          eq(profileDocuments.profileId, existingOwner.id),
          eq(profileDocuments.draftRevision, input.revision),
          writableProfileExists(userId, existingOwner.id),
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
  return { ok: true, revision: nextRevision, profileId: existingOwner.id };
}

export async function publishProfile(
  profileId: string,
  expectedRevision: number,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await currentUser();
  if (!user) return { ok: false, error: "Sign in to publish your profile." };
  return publishProfileForUser(user.id, profileId, expectedRevision);
}

export async function publishProfileForUser(
  userId: string,
  profileId: string,
  expectedRevision: number,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 1)
    return { ok: false, error: "Invalid draft revision. Reload and try again." };
  const [profile] = await db
    .select({
      id: profiles.id,
      username: profiles.username,
      status: profiles.status,
      draft: {
        draftJson: profileDocuments.draftJson,
        draftRevision: profileDocuments.draftRevision,
        draftUsername: profileDocuments.draftUsername,
      },
    })
    .from(profiles)
    .leftJoin(profileDocuments, eq(profileDocuments.profileId, profiles.id))
    .where(and(eq(profiles.id, profileId), eq(profiles.ownerId, userId)))
    .limit(1);
  if (!profile || profile.status !== "active")
    return { ok: false, error: "Create an active profile before publishing." };
  const doc = profile.draft;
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
  const publishedJson = serializeProfileDocument(parsed.data);
  if (new TextEncoder().encode(publishedJson).byteLength > MAX_PROFILE_BYTES)
    return { ok: false, error: PROFILE_SIZE_ERROR };
  const draftUsername = doc.draftUsername ?? profile.username;
  try {
    const [updatedProfile, updatedDocument] = await db.batch([
      db
        .update(profiles)
        .set({ username: draftUsername, updatedAt: Date.now() })
        .where(
          and(
            writableProfile(userId, profile.id),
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
          publishedJson,
          publishedRevision: doc.draftRevision,
          publishedAt: Date.now(),
        })
        .where(
          and(
            eq(profileDocuments.profileId, profile.id),
            eq(profileDocuments.draftRevision, expectedRevision),
            writableProfileExists(userId, profile.id),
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
