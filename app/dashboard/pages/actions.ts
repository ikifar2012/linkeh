"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { drizzle } from "drizzle-orm/d1";
import { eq } from "drizzle-orm";
import { env } from "cloudflare:workers";
import { auth } from "@/lib/server/auth";
import { profiles, profileDocuments } from "@/db/schema";
import { defaultProfileDocument } from "@/lib/profile/schema";
import { validateUsername } from "@/lib/username";
import { getOwnedProfile, SELECTED_PROFILE_COOKIE } from "@/lib/server/selected-profile";
import { recoverySetupRequired } from "@/lib/server/recovery-requirement";

const db = drizzle((env as unknown as CloudflareEnv).DB);

async function selectCookie(id: string) {
  (await cookies()).set(SELECTED_PROFILE_COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}

export async function selectPage(form: FormData) {
  const session = await auth.api.getSession({ headers: await headers() });
  const id = form.get("profileId");
  if (!session || typeof id !== "string" || !(await getOwnedProfile(session.user.id, id)))
    redirect("/dashboard");
  await selectCookie(id);
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard");
}

export async function createPage(form: FormData) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login?next=/dashboard/pages/new");
  if (await recoverySetupRequired(session.user.id))
    redirect("/recovery/setup?next=%2Fdashboard%2Fpages%2Fnew");
  const raw = form.get("username");
  const name = validateUsername(typeof raw === "string" ? raw : "");
  if (!name.ok) redirect(`/dashboard/pages/new?error=${encodeURIComponent(name.error)}`);
  const id = crypto.randomUUID();
  const now = Date.now();
  try {
    await db.batch([
      db.insert(profiles).values({
        id,
        ownerId: session.user.id,
        username: name.username,
        createdAt: now,
        updatedAt: now,
      }),
      db.insert(profileDocuments).values({
        profileId: id,
        draftJson: JSON.stringify(defaultProfileDocument),
        draftUsername: name.username,
        draftRevision: 1,
        updatedAt: now,
      }),
    ]);
  } catch (error) {
    console.error("Failed to create page", error);
    let usernameTaken = false;
    try {
      const [existing] = await db
        .select({ id: profiles.id })
        .from(profiles)
        .where(eq(profiles.username, name.username))
        .limit(1);
      usernameTaken = Boolean(existing);
    } catch {
      // A database error should not be presented as a username conflict.
    }
    const message = usernameTaken
      ? "That username is already taken. Choose another."
      : "Could not create the page. Please try again.";
    redirect(`/dashboard/pages/new?error=${encodeURIComponent(message)}`);
  }
  await selectCookie(id);
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/profile");
}
