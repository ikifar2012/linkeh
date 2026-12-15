import { ownedProfileExists, writableProfileExists } from "@/lib/server/profile/ownership";
import { requestSession } from "@/lib/server/account/request-session";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, desc, eq, gte, isNotNull, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { env } from "cloudflare:workers";
import { customDomains, shortLinkClicks, shortLinks } from "@/db/schema";
import { createShortLinkForProfile } from "@/lib/server/shortlinks/create";
import { webLinkSchema } from "@/lib/profile/url";
import { getSelectedProfile } from "@/lib/server/profile/selection";
import {
  hasPaidAccess,
  requirePaidAccess,
  profileHasPaidAccess,
} from "@/lib/server/billing/paid-access";
import { recoverySetupRequired } from "@/lib/server/recovery/requirement";

const db = drizzle(env.DB);
async function selected(requirePaid = true) {
  const session = await requestSession();
  if (!session) redirect("/login?next=/dashboard/shortlinks");
  if (await recoverySetupRequired(session.user.id))
    redirect("/recovery/setup?next=%2Fdashboard%2Fshortlinks");
  if (requirePaid) await requirePaidAccess(session.user.id);
  return getSelectedProfile(session.user.id);
}
function fail(message: string): never {
  redirect(`/dashboard/shortlinks?error=${encodeURIComponent(message)}`);
}
export async function saveShortLink(form: FormData) {
  const profile = await selected();
  if (!profile || form.get("profileId") !== profile.id)
    return { error: "The selected page changed. Reopen the editor on the right page." } as const;
  const destination = webLinkSchema.safeParse(form.get("destination"));
  if (!destination.success) return { error: "Enter a valid HTTP or HTTPS destination." } as const;
  const title = String(form.get("title") ?? "").trim();
  if (title.length > 100) return { error: "Keep the title under 100 characters." } as const;
  const values = {
    destination: destination.data,
    title: title || new URL(destination.data).hostname,
  };
  const id = String(form.get("id") ?? "");
  if (!id) {
    const result = await createShortLinkForProfile(profile, {
      ...values,
      slug: String(form.get("slug") ?? ""),
    });
    if (!result.ok) return { error: result.error } as const;
    revalidatePath("/dashboard/shortlinks");
    return { url: `https://${result.hostname}/${result.slug}` } as const;
  }
  const updated = await db
    .update(shortLinks)
    .set({ ...values, updatedAt: Date.now() })
    .where(
      and(
        eq(shortLinks.id, id),
        eq(shortLinks.profileId, profile.id),
        eq(shortLinks.updatedAt, Number(form.get("version"))),
        writableProfileExists(profile.ownerId, profile.id, profileHasPaidAccess()),
      ),
    )
    .returning({ id: shortLinks.id });
  if (!updated.length)
    return {
      error: "This link changed elsewhere. Copy your edits and reload before saving.",
    } as const;
  revalidatePath("/dashboard/shortlinks");
  return { url: null } as const;
}
export async function setShortLinkActive(form: FormData) {
  const active = form.get("active") === "true";
  const profile = await selected(active);
  if (!profile) fail("Page not found.");
  const id = String(form.get("id") ?? "");
  const updated = await db
    .update(shortLinks)
    .set({ active, updatedAt: Date.now() })
    .where(
      and(
        eq(shortLinks.id, id),
        eq(shortLinks.profileId, profile.id),
        active
          ? writableProfileExists(profile.ownerId, profile.id, profileHasPaidAccess())
          : ownedProfileExists(profile.ownerId, profile.id),
      ),
    )
    .returning({ id: shortLinks.id });
  if (!updated.length) fail("Short link not found.");
  revalidatePath("/dashboard/shortlinks");
}
export async function loadShortLinks() {
  const profile = await selected(false);
  if (!profile) return { profile: null, domain: null, links: [], stats: [] };
  const domainQuery = db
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
  const linksQuery = db
    .select()
    .from(shortLinks)
    .where(eq(shortLinks.profileId, profile.id))
    .orderBy(desc(shortLinks.createdAt));
  const [[[domain], links], paid] = await Promise.all([
    db.batch([domainQuery, linksQuery]),
    hasPaidAccess(profile.ownerId),
  ]);
  if (!paid || links.length === 0) return { profile, domain: domain ?? null, links, stats: [] };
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
