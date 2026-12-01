import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, desc, eq, gte, isNotNull, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { env } from "cloudflare:workers";
import { customDomains, shortLinkClicks, shortLinks } from "@/db/schema";
import { createShortLinkForProfile } from "@/lib/server/shortlinks/create";
import { webLinkSchema } from "@/lib/profile/url";
import { auth } from "@/lib/server/auth";
import { getSelectedProfile } from "@/lib/server/profile/selection";
import { hasPaidAccess, requirePaidAccess } from "@/lib/server/billing/paid-access";
import { recoverySetupRequired } from "@/lib/server/recovery/requirement";

const db = drizzle(env.DB);
async function selected(requirePaid = true) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login?next=/dashboard/shortlinks");
  if (await recoverySetupRequired(session.user.id))
    redirect("/recovery/setup?next=%2Fdashboard%2Fshortlinks");
  if (requirePaid) await requirePaidAccess(session.user.id);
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
export async function createShortLink(form: FormData) {
  const profile = await selected();
  if (!profile) fail("Create an active page before adding a short link.");
  const values = parse(form);
  const result = await createShortLinkForProfile(profile, {
    ...values,
    slug: String(form.get("slug") ?? ""),
  });
  if (!result.ok) fail(result.error);
  revalidatePath("/dashboard/shortlinks");
  redirect("/dashboard/shortlinks?created=1");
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
  const active = form.get("active") === "true";
  const profile = await selected(active);
  if (!profile) fail("Page not found.");
  const id = String(form.get("id") ?? "");
  const updated = await db
    .update(shortLinks)
    .set({ active, updatedAt: Date.now() })
    .where(and(eq(shortLinks.id, id), eq(shortLinks.profileId, profile.id)))
    .returning({ id: shortLinks.id });
  if (!updated.length) fail("Short link not found.");
  revalidatePath("/dashboard/shortlinks");
}
export async function loadShortLinks() {
  const profile = await selected(false);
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
  if (!(await hasPaidAccess(profile.ownerId)))
    return { profile, domain: domain ?? null, links, stats: [] };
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
