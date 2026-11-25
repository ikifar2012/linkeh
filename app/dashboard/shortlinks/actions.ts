"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, desc, eq, gte, isNotNull, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { env } from "cloudflare:workers";
import { customDomains, shortLinkClicks, shortLinks } from "@/db/schema";
import { webLinkSchema } from "@/lib/profile/url";
import { auth } from "@/lib/server/auth";
import { getSelectedProfile } from "@/lib/server/selected-profile";

const db = drizzle(env.DB);
async function selected() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login?next=/dashboard/shortlinks");
  return getSelectedProfile(session.user.id);
}
function fail(message: string): never {
  redirect(`/dashboard/shortlinks?error=${encodeURIComponent(message)}`);
}
function parse(form: FormData) {
  const destination = webLinkSchema.safeParse(form.get("destination"));
  if (!destination.success) fail("Enter a valid HTTP or HTTPS destination.");
  const title = String(form.get("title") ?? "").trim();
  if (title.length > 100) fail("Keep the title under 100 characters.");
  return { destination: destination.data, title: title || new URL(destination.data).hostname };
}
function makeSlug() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  return Array.from(bytes, (value) => alphabet[value % alphabet.length]).join("");
}
export async function createShortLink(form: FormData) {
  const profile = await selected();
  if (!profile || profile.status !== "active")
    fail("Create an active page before adding a short link.");
  const [domain] = await db
    .select({ hostname: customDomains.hostname })
    .from(customDomains)
    .where(
      and(
        eq(customDomains.profileId, profile.id),
        eq(customDomains.status, "active"),
        isNotNull(customDomains.verifiedAt),
      ),
    )
    .limit(1);
  if (!domain) fail("Connect and activate a custom domain before creating short links.");
  const values = parse(form);
  const custom = String(form.get("slug") ?? "")
    .trim()
    .toLowerCase();
  if (custom && !/^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/.test(custom))
    fail("Use 3–40 letters, numbers, or hyphens; start and end with a letter or number.");
  if (
    [
      "login",
      "signup",
      "dashboard",
      "recovery",
      "forgot-password",
      "reset-password",
      "api",
    ].includes(custom)
  )
    fail("That address is reserved. Choose another ending.");
  const now = Date.now();
  for (let attempt = 0; attempt < 3; attempt++) {
    const slug = custom || makeSlug();
    try {
      await db.insert(shortLinks).values({
        id: crypto.randomUUID(),
        profileId: profile.id,
        slug,
        ...values,
        createdAt: now,
        updatedAt: now,
      });
    } catch (error) {
      const [existing] = await db
        .select({ id: shortLinks.id })
        .from(shortLinks)
        .where(and(eq(shortLinks.slug, slug), eq(shortLinks.profileId, profile.id)))
        .limit(1);
      if (!existing) {
        console.error("Failed to create short link", error);
        fail("Couldn’t create your short link. Please try again.");
      }
      if (custom) fail("That short address is already in use. Try another.");
      continue;
    }
    revalidatePath("/dashboard/shortlinks");
    redirect("/dashboard/shortlinks?created=1");
  }
  fail("Couldn’t create your short link. Please try again.");
}
export async function updateShortLink(form: FormData) {
  const profile = await selected();
  if (!profile) fail("Page not found.");
  const id = String(form.get("id") ?? "");
  const values = parse(form);
  const updated = await db
    .update(shortLinks)
    .set({ ...values, updatedAt: Date.now() })
    .where(and(eq(shortLinks.id, id), eq(shortLinks.profileId, profile.id)))
    .returning({ id: shortLinks.id });
  if (!updated.length) fail("Short link not found.");
  revalidatePath("/dashboard/shortlinks");
  redirect("/dashboard/shortlinks?saved=1");
}
export async function setShortLinkActive(form: FormData) {
  const profile = await selected();
  if (!profile) fail("Page not found.");
  const id = String(form.get("id") ?? "");
  const active = form.get("active") === "true";
  const updated = await db
    .update(shortLinks)
    .set({ active, updatedAt: Date.now() })
    .where(and(eq(shortLinks.id, id), eq(shortLinks.profileId, profile.id)))
    .returning({ id: shortLinks.id });
  if (!updated.length) fail("Short link not found.");
  revalidatePath("/dashboard/shortlinks");
}
export async function loadShortLinks() {
  const profile = await selected();
  if (!profile) return { profile: null, domain: null, links: [], stats: [] };
  const [domain] = await db
    .select({ hostname: customDomains.hostname })
    .from(customDomains)
    .where(
      and(
        eq(customDomains.profileId, profile.id),
        eq(customDomains.status, "active"),
        isNotNull(customDomains.verifiedAt),
      ),
    )
    .limit(1);
  const links = await db
    .select()
    .from(shortLinks)
    .where(eq(shortLinks.profileId, profile.id))
    .orderBy(desc(shortLinks.createdAt));
  const since = new Date(Date.now() - 29 * 86400_000).toISOString().slice(0, 10);
  const stats = await db
    .select({
      id: shortLinkClicks.shortLinkId,
      referrer: shortLinkClicks.referrerHost,
      clicks: sql<number>`sum(${shortLinkClicks.clicks})`,
    })
    .from(shortLinkClicks)
    .innerJoin(shortLinks, eq(shortLinks.id, shortLinkClicks.shortLinkId))
    .where(and(eq(shortLinks.profileId, profile.id), gte(shortLinkClicks.day, since)))
    .groupBy(shortLinkClicks.shortLinkId, shortLinkClicks.referrerHost);
  return { profile, domain: domain ?? null, links, stats };
}
