import { writableProfile } from "@/lib/server/profile/ownership";
import { profileHasPaidAccess } from "@/lib/server/billing/paid-access";
import { and, eq, exists, isNotNull, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { env } from "cloudflare:workers";
import { customDomains, profiles, shortLinks } from "@/db/schema";

const db = drizzle(env.DB);

export const SHORT_LINK_SLUG_ERROR =
  "Use 3–40 letters, numbers, or hyphens; start and end with a letter or number.";
const RESERVED_SLUGS = [
  "login",
  "signup",
  "dashboard",
  "recovery",
  "forgot-password",
  "reset-password",
  "api",
];

export type CreateShortLinkResult =
  { ok: true; id: string; slug: string; hostname: string } | { ok: false; error: string };

const NO_DOMAIN = "Connect and activate a custom domain before creating short links.";

/** Callers must already have validated the destination and title. */
export async function createShortLinkForProfile(
  profile: { id: string; ownerId: string; status: string },
  values: { slug: string; destination: string; title: string },
): Promise<CreateShortLinkResult> {
  if (profile.status !== "active")
    return { ok: false, error: "Create an active page before adding a short link." };
  const slug = values.slug.trim().toLowerCase();
  if (!/^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/.test(slug))
    return { ok: false, error: SHORT_LINK_SLUG_ERROR };
  if (RESERVED_SLUGS.includes(slug))
    return { ok: false, error: "That address is reserved. Choose another ending." };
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
  if (!domain) return { ok: false, error: NO_DOMAIN };
  const now = Date.now();
  const id = crypto.randomUUID();
  try {
    const rows = await db
      .insert(shortLinks)
      .select(
        db
          .select({
            id: sql<string>`${id}`.as("id"),
            profileId: profiles.id,
            slug: sql<string>`${slug}`.as("slug"),
            destination: sql<string>`${values.destination}`.as("destination"),
            title: sql<string>`${values.title}`.as("title"),
            active: sql<boolean>`1`.as("active"),
            createdAt: sql<number>`${now}`.as("createdAt"),
            updatedAt: sql<number>`${now}`.as("updatedAt"),
          })
          .from(profiles)
          .where(
            and(
              writableProfile(profile.ownerId, profile.id),
              profileHasPaidAccess(),
              exists(
                db
                  .select({ id: customDomains.id })
                  .from(customDomains)
                  .where(
                    and(
                      eq(customDomains.profileId, profiles.id),
                      eq(customDomains.status, "active"),
                      isNotNull(customDomains.verifiedAt),
                    ),
                  ),
              ),
            ),
          ),
      )
      .returning({ id: shortLinks.id });
    if (!rows.length) return { ok: false, error: NO_DOMAIN };
  } catch (error) {
    const [existing] = await db
      .select({ id: shortLinks.id })
      .from(shortLinks)
      .where(and(eq(shortLinks.slug, slug), eq(shortLinks.profileId, profile.id)))
      .limit(1);
    if (!existing) {
      console.error("Failed to create short link", error);
      return { ok: false, error: "Couldn’t create your short link. Please try again." };
    }
    return { ok: false, error: "That short address is already in use. Try another." };
  }
  return { ok: true, id, slug, hostname: domain.hostname };
}
