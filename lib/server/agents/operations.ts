import { and, asc, desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { env } from "cloudflare:workers";
import { customDomains, profileDocuments, profiles, shortLinks } from "@/db/schema";
import {
  defaultProfileDocument,
  migrateProfileDocument,
  safeMigrateProfileDocument,
  type ProfileDocument,
} from "@/lib/profile/schema";
import { webLinkSchema } from "@/lib/profile/url";
import { hasPaidAccess } from "@/lib/server/billing/paid-access";
import { publishProfileForUser, saveProfileForUser } from "@/lib/server/profile/editor";
import { createShortLinkForProfile } from "@/lib/server/shortlinks/create";
import { recoverySetupRequired } from "@/lib/server/recovery/requirement";
import { listOwnedProfiles } from "@/lib/server/profile/selected";
import { creatorAddress } from "@/lib/profile/address";
import { validateUsername } from "@/lib/username";
import {
  addCustomDomain as addCustomDomainForUser,
  refreshCustomDomain as refreshCustomDomainForUser,
} from "@/lib/server/domains/actions";
import { loadAnalyticsForAgent } from "@/lib/server/analytics/dashboard";
import { customAnalyticsPeriod, type AnalyticsRange } from "@/lib/profile/analytics-period";

const db = drizzle(env.DB);

export type AgentResult<T> = { ok: true; data: T } | { ok: false; error: string; status: number };
const fail = (error: string, status = 400): { ok: false; error: string; status: number } => ({
  ok: false,
  error,
  status,
});

async function resolvePage(userId: string, username?: string) {
  if (await recoverySetupRequired(userId))
    return fail(
      "Finish account recovery setup at /recovery/setup before using the agent API.",
      403,
    );
  const pages = await listOwnedProfiles(userId);
  if (!pages.length) return fail("Create a page in the Linkeh dashboard first.", 404);
  const name = username?.trim().toLowerCase().replace(/^@/, "");
  if (!name) {
    if (pages.length > 1)
      return fail(
        `This account has several pages (${pages.map((page) => page.username).join(", ")}). Specify \`page\`.`,
      );
    return { ok: true as const, page: pages[0] };
  }
  const page = pages.find((item) => item.username === name);
  return page ? { ok: true as const, page } : fail(`No page named "${name}" on this account.`, 404);
}

export async function listPages(userId: string): Promise<AgentResult<unknown>> {
  const pages = await listOwnedProfiles(userId);
  return {
    ok: true,
    data: {
      pages: pages.map((page) => ({
        username: page.username,
        status: page.status,
        url: creatorAddress(page.username, env.BASE_DOMAIN, env.APP_URL),
      })),
    },
  };
}

export async function listCustomDomains(
  userId: string,
  pageName?: string,
): Promise<AgentResult<unknown>> {
  const resolved = await resolvePage(userId, pageName);
  if (!resolved.ok) return resolved;
  const rows = await db
    .select()
    .from(customDomains)
    .where(eq(customDomains.profileId, resolved.page.id));
  return {
    ok: true,
    data: {
      page: resolved.page.username,
      domains: rows.map((domain) => ({
        id: domain.id,
        hostname: domain.hostname,
        status: domain.status,
        verified: domain.verifiedAt !== null,
        verificationTxt: `linkeh-verify=${domain.id}`,
      })),
    },
  };
}

export async function getAnalytics(
  userId: string,
  input: { page?: string; range?: string; from?: string; to?: string },
): Promise<AgentResult<unknown>> {
  const resolved = await resolvePage(userId, input.page);
  if (!resolved.ok) return resolved;
  if (!(await hasPaidAccess(userId)))
    return fail("Analytics require an active Linkeh subscription or trial.", 402);
  if ((input.from && !input.to) || (!input.from && input.to))
    return fail("Provide both `from` and `to` dates for a custom analytics range.");
  const dates = input.from && input.to ? { from: input.from, to: input.to } : undefined;
  if (dates && !customAnalyticsPeriod(dates.from, dates.to))
    return fail("Choose valid dates within the last 90 days, with `from` on or before `to`.");
  const range = Number(input.range ?? "30") as AnalyticsRange;
  if (![7, 30, 90].includes(range)) return fail("`range` must be 7, 30, or 90 days.");
  const summary = await loadAnalyticsForAgent(userId, resolved.page.id, range, dates);
  if (!summary) return fail("Could not load analytics for this page.", 404);
  return { ok: true, data: summary };
}

export async function addCustomDomain(
  userId: string,
  input: { page?: string; hostname: string },
): Promise<AgentResult<unknown>> {
  const resolved = await resolvePage(userId, input.page);
  if (!resolved.ok) return resolved;
  const result = await addCustomDomainForUser(input.hostname, resolved.page.id, userId);
  if (!result.ok) return fail(result.error, /not available|plan/.test(result.error) ? 402 : 400);
  const hostname = result.domain.hostname;
  const dnsRecords: Array<{ type: string; name: string; value: string; ttl?: number }> = [
    {
      type: "TXT",
      name: `_linkeh-verification.${hostname}`,
      value: result.domain.verificationTxt,
    },
  ];
  const cnameTarget = (env as unknown as CloudflareEnv).CLOUDFLARE_CNAME_TARGET?.trim().replace(
    /\.$/,
    "",
  );
  if (cnameTarget) dnsRecords.push({ type: "CNAME", name: hostname, value: cnameTarget });
  for (const record of result.providerDetails.records) {
    if (record.type === "CNAME" && record.purpose === "routing" && cnameTarget) continue;
    if (
      dnsRecords.some(
        (existing) =>
          existing.type === record.type &&
          existing.name === record.name &&
          existing.value === record.value,
      )
    )
      continue;
    dnsRecords.push(record);
  }
  return { ok: true, data: { ...result, dnsRecords } };
}

export async function refreshCustomDomain(
  userId: string,
  input: { page?: string; id: string },
): Promise<AgentResult<unknown>> {
  const resolved = await resolvePage(userId, input.page);
  if (!resolved.ok) return resolved;
  const result = await refreshCustomDomainForUser(input.id, resolved.page.id, userId);
  if (!result.ok) return fail(result.error, /unavailable|plan/.test(result.error) ? 402 : 400);
  return { ok: true, data: result };
}

export async function createPage(userId: string, username: string): Promise<AgentResult<unknown>> {
  if (await recoverySetupRequired(userId))
    return fail(
      "Finish account recovery setup at /recovery/setup before using the agent API.",
      403,
    );
  const validated = validateUsername(username);
  if (!validated.ok) return fail(validated.error);
  const id = crypto.randomUUID();
  const now = Date.now();
  try {
    await db.batch([
      db.insert(profiles).values({
        id,
        ownerId: userId,
        username: validated.username,
        createdAt: now,
        updatedAt: now,
      }),
      db.insert(profileDocuments).values({
        profileId: id,
        draftJson: JSON.stringify(defaultProfileDocument),
        draftUsername: validated.username,
        draftRevision: 1,
        updatedAt: now,
      }),
    ]);
  } catch {
    return fail("That username may already be taken, or the page could not be created.", 409);
  }
  return {
    ok: true,
    data: {
      username: validated.username,
      status: "active",
      url: creatorAddress(validated.username, env.BASE_DOMAIN, env.APP_URL),
    },
  };
}

export async function getProfile(userId: string, pageName?: string): Promise<AgentResult<unknown>> {
  const resolved = await resolvePage(userId, pageName);
  if (!resolved.ok) return resolved;
  const loaded = await loadDocument(resolved.page.id);
  if (!loaded)
    return fail("The page draft could not be read. Open the dashboard to repair it.", 409);
  return {
    ok: true,
    data: {
      username: loaded.doc.draftUsername ?? resolved.page.username,
      publishedUsername: loaded.doc.publishedJson ? resolved.page.username : null,
      revision: loaded.doc.draftRevision,
      published: loaded.doc.publishedJson !== null,
      hasUnpublishedChanges:
        loaded.doc.publishedJson !== null &&
        loaded.doc.publishedRevision !== loaded.doc.draftRevision,
      document: loaded.document,
    },
  };
}

export async function updateProfile(
  userId: string,
  input: { page?: string; username?: string; document: ProfileDocument; publish?: boolean },
): Promise<AgentResult<unknown>> {
  const resolved = await resolvePage(userId, input.page);
  if (!resolved.ok) return resolved;
  const loaded = await loadDocument(resolved.page.id);
  if (!loaded)
    return fail("The page draft could not be read. Open the dashboard to repair it.", 409);
  const saved = await saveProfileForUser(userId, {
    profileId: resolved.page.id,
    username: input.username ?? loaded.doc.draftUsername ?? resolved.page.username,
    document: input.document,
    revision: loaded.doc.draftRevision,
  });
  if (!saved.ok)
    return fail(saved.error, /changed in another session/.test(saved.error) ? 409 : 400);
  const shouldPublish = input.publish ?? loaded.doc.publishedJson !== null;
  if (!shouldPublish)
    return {
      ok: true,
      data: {
        username: input.username ?? loaded.doc.draftUsername ?? resolved.page.username,
        published: false,
        revision: saved.revision,
      },
    };
  try {
    const result = await publishProfileForUser(userId, resolved.page.id, saved.revision);
    if (!result.ok)
      return {
        ok: true,
        data: { published: false, revision: saved.revision, publicationError: result.error },
      };
    return {
      ok: true,
      data: {
        username: input.username ?? loaded.doc.draftUsername ?? resolved.page.username,
        published: true,
        revision: saved.revision,
      },
    };
  } catch {
    return {
      ok: true,
      data: {
        published: null,
        revision: saved.revision,
        publicationError: "Publication status is unknown. Check the page before publishing again.",
      },
    };
  }
}

async function loadDocument(profileId: string) {
  const [doc] = await db
    .select()
    .from(profileDocuments)
    .where(eq(profileDocuments.profileId, profileId))
    .limit(1);
  if (!doc) return null;
  try {
    return { doc, document: migrateProfileDocument(JSON.parse(doc.draftJson)) };
  } catch {
    return null;
  }
}

export async function listLinks(userId: string, pageName?: string): Promise<AgentResult<unknown>> {
  const resolved = await resolvePage(userId, pageName);
  if (!resolved.ok) return resolved;
  const loaded = await loadDocument(resolved.page.id);
  if (!loaded)
    return fail("The page draft could not be read. Open the dashboard to repair it.", 409);
  const groups = new Map((loaded.document.linkGroups ?? []).map((group) => [group.id, group.name]));
  return {
    ok: true,
    data: {
      page: resolved.page.username,
      published: loaded.doc.publishedJson !== null,
      hasUnpublishedChanges:
        loaded.doc.publishedJson !== null &&
        loaded.doc.publishedRevision !== loaded.doc.draftRevision,
      links: loaded.document.blocks.flatMap((block) =>
        block.type === "link"
          ? [
              {
                id: block.id,
                title: block.data.title,
                url: block.data.url,
                description: block.data.description ?? null,
                group: block.data.groupId ? (groups.get(block.data.groupId) ?? null) : null,
                enabled: block.enabled,
              },
            ]
          : [],
      ),
    },
  };
}

export async function listTabs(userId: string, pageName?: string): Promise<AgentResult<unknown>> {
  const resolved = await resolvePage(userId, pageName);
  if (!resolved.ok) return resolved;
  const loaded = await loadDocument(resolved.page.id);
  if (!loaded)
    return fail("The page draft could not be read. Open the dashboard to repair it.", 409);
  return {
    ok: true,
    data: {
      page: resolved.page.username,
      tabs: (loaded.document.linkGroups ?? []).map((group) => ({
        id: group.id,
        name: group.name,
        blockCount: loaded.document.blocks.filter(
          (block) =>
            (block.type === "link" || block.type === "heading") && block.data.groupId === group.id,
        ).length,
      })),
    },
  };
}

export async function createTab(
  userId: string,
  input: { page?: string; name: string; publish?: boolean },
): Promise<AgentResult<unknown>> {
  const name = input.name.trim();
  const id = `group-${crypto.randomUUID().slice(0, 8)}`;
  const result = await editDraft(userId, input.page, input.publish, (document) => {
    const groups = (document.linkGroups ??= []);
    if (groups.length >= 12) return "This page already has the maximum number of tabs.";
    if (groups.some((group) => group.name.toLowerCase() === name.toLowerCase()))
      return `A tab named "${name}" already exists on this page.`;
    groups.push({ id, name });
    const valid = safeMigrateProfileDocument(document);
    return valid.success ? null : valid.error;
  });
  return result.ok ? { ok: true, data: { id, name, ...result.data } } : result;
}

const MAX_ATTEMPTS = 3;

/** Applies `change` to the draft with optimistic concurrency, then optionally publishes it. */
async function editDraft(
  userId: string,
  pageName: string | undefined,
  publish: boolean | undefined,
  change: (document: ReturnType<typeof migrateProfileDocument>) => string | null,
): Promise<AgentResult<{ page: string; published: boolean | null; publicationError?: string }>> {
  const resolved = await resolvePage(userId, pageName);
  if (!resolved.ok) return resolved;
  const { page } = resolved;
  if (page.status !== "active") return fail("This page is suspended.", 403);
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const loaded = await loadDocument(page.id);
    if (!loaded)
      return fail("The page draft could not be read. Open the dashboard to repair it.", 409);
    const error = change(loaded.document);
    if (error) return fail(error);
    const saved = await saveProfileForUser(userId, {
      profileId: page.id,
      username: loaded.doc.draftUsername ?? page.username,
      document: loaded.document,
      revision: loaded.doc.draftRevision,
    });
    if (!saved.ok) {
      if (/changed in another session/.test(saved.error) && attempt < MAX_ATTEMPTS - 1) continue;
      return fail(saved.error, /changed in another session/.test(saved.error) ? 409 : 400);
    }
    const shouldPublish = publish ?? loaded.doc.publishedJson !== null;
    if (!shouldPublish) return { ok: true, data: { page: page.username, published: false } };
    let published: Awaited<ReturnType<typeof publishProfileForUser>>;
    try {
      published = await publishProfileForUser(userId, page.id, saved.revision);
    } catch {
      return {
        ok: true,
        data: {
          page: page.username,
          published: null,
          publicationError:
            "Publication status is unknown. Check the page before publishing again.",
        },
      };
    }
    if (!published.ok)
      return {
        ok: true,
        data: { page: page.username, published: false, publicationError: published.error },
      };
    return { ok: true, data: { page: loaded.doc.draftUsername ?? page.username, published: true } };
  }
  return fail("The page kept changing. Try again.", 409);
}

export async function addLink(
  userId: string,
  input: {
    page?: string;
    title: string;
    url: string;
    description?: string;
    group?: string;
    publish?: boolean;
  },
): Promise<AgentResult<unknown>> {
  const url = webLinkSchema.safeParse(input.url);
  if (!url.success) return fail("`url` must be a full HTTP or HTTPS link without credentials.");
  const id = `agent-${crypto.randomUUID().slice(0, 12)}`;
  const result = await editDraft(userId, input.page, input.publish, (document) => {
    let groupId: string | undefined;
    const groupName = input.group?.trim();
    if (groupName) {
      const groups = (document.linkGroups ??= []);
      const existing = groups.find((group) => group.name.toLowerCase() === groupName.toLowerCase());
      if (existing) groupId = existing.id;
      else {
        if (groups.length >= 12) return "This page already has the maximum number of link groups.";
        groupId = `group-${crypto.randomUUID().slice(0, 8)}`;
        groups.push({ id: groupId, name: groupName });
      }
    }
    document.blocks.push({
      id,
      type: "link",
      enabled: true,
      style: {},
      data: {
        title: input.title,
        url: url.data,
        ...(input.description?.trim() ? { description: input.description.trim() } : {}),
        ...(groupId ? { groupId } : {}),
      },
    });
    const valid = safeMigrateProfileDocument(document);
    return valid.success ? null : valid.error;
  });
  return result.ok ? { ok: true, data: { id, ...result.data } } : result;
}

export async function removeLink(
  userId: string,
  input: { page?: string; id: string; publish?: boolean },
): Promise<AgentResult<unknown>> {
  const result = await editDraft(userId, input.page, input.publish, (document) => {
    const index = document.blocks.findIndex(
      (block) => block.type === "link" && block.id === input.id,
    );
    if (index < 0) return `No link with id "${input.id}" on this page.`;
    document.blocks.splice(index, 1);
    return null;
  });
  return result.ok ? { ok: true, data: { id: input.id, ...result.data } } : result;
}

export async function listShortLinks(
  userId: string,
  pageName?: string,
): Promise<AgentResult<unknown>> {
  const resolved = await resolvePage(userId, pageName);
  if (!resolved.ok) return resolved;
  const [domain] = await db
    .select({ hostname: customDomains.hostname })
    .from(customDomains)
    .where(and(eq(customDomains.profileId, resolved.page.id), eq(customDomains.status, "active")))
    .limit(1);
  const rows = await db
    .select()
    .from(shortLinks)
    .where(eq(shortLinks.profileId, resolved.page.id))
    .orderBy(desc(shortLinks.createdAt), asc(shortLinks.slug));
  return {
    ok: true,
    data: {
      page: resolved.page.username,
      domain: domain?.hostname ?? null,
      shortLinks: rows.map((row) => ({
        id: row.id,
        slug: row.slug,
        url: domain ? `https://${domain.hostname}/${row.slug}` : null,
        destination: row.destination,
        title: row.title,
        active: row.active,
      })),
    },
  };
}

export async function createShortLink(
  userId: string,
  input: { page?: string; slug: string; destination: string; title?: string },
): Promise<AgentResult<unknown>> {
  const resolved = await resolvePage(userId, input.page);
  if (!resolved.ok) return resolved;
  if (!(await hasPaidAccess(userId)))
    return fail("Short links need an active Linkeh subscription or trial.", 402);
  const destination = webLinkSchema.safeParse(input.destination);
  if (!destination.success)
    return fail("`destination` must be a full HTTP or HTTPS link without credentials.");
  const title = input.title?.trim() || new URL(destination.data).hostname;
  if (title.length > 100) return fail("Keep the title under 100 characters.");
  const created = await createShortLinkForProfile(resolved.page, {
    slug: input.slug,
    destination: destination.data,
    title,
  });
  if (!created.ok) return fail(created.error, /already in use/.test(created.error) ? 409 : 400);
  return {
    ok: true,
    data: {
      id: created.id,
      slug: created.slug,
      url: `https://${created.hostname}/${created.slug}`,
      destination: destination.data,
      title,
    },
  };
}

export async function updateShortLink(
  userId: string,
  input: { page?: string; id: string; destination?: string; title?: string; active?: boolean },
): Promise<AgentResult<unknown>> {
  const resolved = await resolvePage(userId, input.page);
  if (!resolved.ok) return resolved;
  if (input.active === true && !(await hasPaidAccess(userId)))
    return fail("Short links need an active Linkeh subscription or trial.", 402);
  const values: Partial<typeof shortLinks.$inferInsert> = { updatedAt: Date.now() };
  if (input.destination !== undefined) {
    const destination = webLinkSchema.safeParse(input.destination);
    if (!destination.success)
      return fail("`destination` must be a full HTTP or HTTPS link without credentials.");
    values.destination = destination.data;
    values.title = input.title?.trim() || new URL(destination.data).hostname;
  } else if (input.title !== undefined) {
    const title = input.title.trim();
    if (!title || title.length > 100) return fail("Keep the title between 1 and 100 characters.");
    values.title = title;
  }
  if (input.active !== undefined) values.active = input.active;
  const updated = await db
    .update(shortLinks)
    .set(values)
    .where(and(eq(shortLinks.id, input.id), eq(shortLinks.profileId, resolved.page.id)))
    .returning({ id: shortLinks.id, slug: shortLinks.slug });
  if (!updated.length) return fail("Short link not found on this page.", 404);
  return { ok: true, data: { ...updated[0], ...values } };
}
