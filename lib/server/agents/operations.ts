import { ownedProfileExists, writableProfileExists } from "@/lib/server/profile/ownership";
import { and, asc, desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { env } from "cloudflare:workers";
import { customDomains, profileDocuments, profiles, shortLinks } from "@/db/schema";
import {
  defaultProfileDocument,
  MAX_PROFILE_BYTES,
  migrateProfileDocument,
  profileExceedsWriteLimit,
  safeMigrateProfileDocument,
  type ProfileDocument,
} from "@/lib/profile/schema";
import { webLinkSchema } from "@/lib/profile/url";
import { hasPaidAccess, profileHasPaidAccess } from "@/lib/server/billing/paid-access";
import { publishProfileForUser, saveProfileForUser } from "@/lib/server/profile/editor";
import { createShortLinkForProfile } from "@/lib/server/shortlinks/create";
import { recoverySetupRequired } from "@/lib/server/recovery/requirement";
import { listOwnedProfiles } from "@/lib/server/profile/selected";
import { creatorAddress } from "@/lib/profile/address";
import { validateUsername } from "@/lib/username";
import {
  addCustomDomainForUser,
  connectDomainDnsForUser,
  refreshCustomDomainForUser,
  removeCustomDomainForUser,
} from "@/lib/server/domains/actions";
import { loadAnalyticsForAgent } from "@/lib/server/analytics/dashboard";
import { customAnalyticsPeriod, type AnalyticsRange } from "@/lib/profile/analytics-period";
import { analyticsCsv } from "@/lib/profile/analytics-csv";
import { createAnalyticsReport } from "@/lib/profile/analytics-report";
import type { AnalyticsSummary } from "@/lib/server/analytics/dashboard";
import { fetchLinktreeImport } from "@/lib/server/linktree-import";
import { restorePublishedDraftForUser } from "@/lib/server/profile/editor";
import { getAccess } from "@/lib/server/billing/paid-access";

const db = drizzle(env.DB);

export type AgentResult<T> = { ok: true; data: T } | { ok: false; error: string; status: number };
const fail = (error: string, status = 400): { ok: false; error: string; status: number } => ({
  ok: false,
  error,
  status,
});

async function pageAddress(profileId: string, username: string) {
  const subdomainUrl = creatorAddress(username, env.BASE_DOMAIN, env.APP_URL);
  const [domain] = await db
    .select({ hostname: customDomains.hostname })
    .from(customDomains)
    .where(and(eq(customDomains.profileId, profileId), eq(customDomains.status, "active")))
    .limit(1);
  return {
    url: domain ? `https://${domain.hostname}` : subdomainUrl,
    customDomain: domain?.hostname ?? null,
    subdomainUrl,
  };
}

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
      pages: await Promise.all(
        pages.map(async (page) => ({
          username: page.username,
          status: page.status,
          ...(await pageAddress(page.id, page.username)),
        })),
      ),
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

export async function removeCustomDomain(
  userId: string,
  input: { page?: string; id: string },
): Promise<AgentResult<unknown>> {
  const resolved = await resolvePage(userId, input.page);
  if (!resolved.ok) return resolved;
  const result = await removeCustomDomainForUser(userId, input.id, resolved.page.id);
  if (!result.ok) return fail(result.error);
  return { ok: true, data: { id: input.id, removed: true } };
}

export async function connectCustomDomain(
  userId: string,
  input: { page?: string; id: string },
): Promise<AgentResult<unknown>> {
  const resolved = await resolvePage(userId, input.page);
  if (!resolved.ok) return resolved;
  const result = await connectDomainDnsForUser(userId, input.id, resolved.page.id);
  if (!result.ok) return fail(result.error);
  return { ok: true, data: result };
}

export async function subscriptionStatus(userId: string): Promise<AgentResult<unknown>> {
  const access = await getAccess(userId);
  return {
    ok: true,
    data: {
      subscriptionStatus: access.account?.status ?? "none",
      subscribed: access.subscribed,
      trialExpiresAt: access.trialExpiresAt,
      administratorAccess: access.admin,
      paidFeaturesAvailable: access.allowed,
      features: ["custom_domains", "short_links", "analytics"],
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

function base64(bytes: Uint8Array): string {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000)
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  return btoa(binary);
}

async function readReportFont(filename: string): Promise<Uint8Array> {
  const bindings = env as unknown as {
    APP_URL: string;
    ASSETS: { fetch(request: Request): Promise<Response> };
  };
  const response = await bindings.ASSETS.fetch(
    new Request(new URL(`/report-fonts/${filename}`, bindings.APP_URL)),
  );
  if (!response.ok) throw new Error(`Could not load report font ${filename}.`);
  return new Uint8Array(await response.arrayBuffer());
}

export async function exportAnalytics(
  userId: string,
  input: {
    page?: string;
    range?: string;
    from?: string;
    to?: string;
    format: "csv" | "pdf";
  },
): Promise<AgentResult<unknown>> {
  const report = await getAnalytics(userId, input);
  if (!report.ok) return report;
  const summary = report.data as AnalyticsSummary;
  const stem = `linkeh-${summary.username ?? "creator"}-${summary.range}d-report`;
  if (input.format === "csv")
    return {
      ok: true,
      data: {
        filename: `${stem}.csv`,
        contentType: "text/csv; charset=utf-8",
        content: analyticsCsv(summary),
      },
    };
  try {
    const [regular, bold, fallbackRegular, fallbackBold] = await Promise.all([
      readReportFont("Inter-Regular.ttf"),
      readReportFont("Inter-SemiBold.ttf"),
      readReportFont("DejaVuSans.ttf"),
      readReportFont("DejaVuSans-Bold.ttf"),
    ]);
    const pdf = await createAnalyticsReport(summary, regular, bold, [
      fallbackRegular,
      fallbackBold,
    ]);
    return {
      ok: true,
      data: {
        filename: `${stem}.pdf`,
        contentType: "application/pdf",
        contentBase64: base64(pdf.bytes),
        warning: pdf.missingGlyphs
          ? "Some characters were not available in the report fonts and appear as question marks."
          : null,
      },
    };
  } catch {
    return fail("Could not generate the analytics PDF report.", 500);
  }
}

export async function addCustomDomain(
  userId: string,
  input: { page?: string; hostname: string },
): Promise<AgentResult<unknown>> {
  const resolved = await resolvePage(userId, input.page);
  if (!resolved.ok) return resolved;
  const result = await addCustomDomainForUser(userId, input.hostname, resolved.page.id);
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
  const result = await refreshCustomDomainForUser(userId, input.id, resolved.page.id);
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
      ...(await pageAddress(resolved.page.id, resolved.page.username)),
      revision: loaded.doc.draftRevision,
      published: loaded.doc.publishedJson !== null,
      hasUnpublishedChanges:
        loaded.doc.publishedJson !== null &&
        loaded.doc.publishedRevision !== loaded.doc.draftRevision,
      document: loaded.document,
    },
  };
}

export async function getProfileRecoveryStatus(
  userId: string,
  pageName?: string,
): Promise<AgentResult<unknown>> {
  const resolved = await resolvePage(userId, pageName);
  if (!resolved.ok) return resolved;
  const [doc] = await db
    .select()
    .from(profileDocuments)
    .where(eq(profileDocuments.profileId, resolved.page.id))
    .limit(1);
  if (!doc) return fail("Profile document is missing.", 404);
  let draftRaw: unknown;
  let publishedRaw: unknown;
  try {
    draftRaw = JSON.parse(doc.draftJson);
  } catch {
    draftRaw = null;
  }
  try {
    publishedRaw = doc.publishedJson ? JSON.parse(doc.publishedJson) : null;
  } catch {
    publishedRaw = null;
  }
  const draft = safeMigrateProfileDocument(draftRaw);
  const published = publishedRaw ? safeMigrateProfileDocument(publishedRaw) : null;
  const canRestore =
    !draft.success &&
    published?.success === true &&
    !profileExceedsWriteLimit(published.data) &&
    new TextEncoder().encode(doc.publishedJson ?? "").byteLength <= MAX_PROFILE_BYTES;
  return {
    ok: true,
    data: {
      page: resolved.page.username,
      revision: doc.draftRevision,
      draftReadable: draft.success,
      publishedVersionAvailable: published?.success === true,
      canRestore,
    },
  };
}

export async function restorePublishedDraft(
  userId: string,
  input: { page?: string; expectedRevision: number },
): Promise<AgentResult<unknown>> {
  const resolved = await resolvePage(userId, input.page);
  if (!resolved.ok) return resolved;
  const result = await restorePublishedDraftForUser(
    userId,
    resolved.page.id,
    input.expectedRevision,
  );
  if (!result.ok)
    return fail(result.error, /changed in another session/.test(result.error) ? 409 : 400);
  return { ok: true, data: { page: resolved.page.username, restored: true } };
}

export async function importLinktree(
  userId: string,
  input: { page?: string; url: string; includeProfile?: boolean; publish?: boolean },
): Promise<AgentResult<unknown>> {
  const imported = await fetchLinktreeImport(input.url);
  if (!imported.ok) return fail(imported.error);
  const existingUrls = (blocks: ProfileDocument["blocks"]) =>
    new Set(
      blocks.flatMap((block) =>
        block.type === "link"
          ? [block.data.url]
          : block.type === "socials"
            ? block.data.items.map((item) => item.url)
            : block.type === "image" && block.data.href
              ? [block.data.href]
              : [],
      ),
    );
  let added = 0;
  const result = await editDraft(userId, input.page, input.publish, (document) => {
    const urls = existingUrls(document.blocks);
    const additions = imported.data.blocks.flatMap((block): ProfileDocument["blocks"] => {
      if (block.type === "link") {
        if (urls.has(block.data.url)) return [];
        urls.add(block.data.url);
        return [block];
      }
      if (block.type === "socials") {
        const items = block.data.items.filter((item) => {
          if (urls.has(item.url)) return false;
          urls.add(item.url);
          return true;
        });
        return items.length ? [{ ...block, data: { items } }] : [];
      }
      if (block.type === "image" && block.data.href) {
        if (urls.has(block.data.href)) return [];
        urls.add(block.data.href);
      }
      return [block];
    });
    added = additions.length;
    document.blocks.push(...additions);
    if (input.includeProfile) {
      document.profile = {
        ...document.profile,
        ...(imported.data.displayName ? { displayName: imported.data.displayName } : {}),
        ...(imported.data.bio ? { bio: imported.data.bio } : {}),
        ...(imported.data.avatar ? { avatar: imported.data.avatar } : {}),
      };
    }
    const valid = safeMigrateProfileDocument(document);
    return valid.success ? null : valid.error;
  });
  return result.ok
    ? {
        ok: true,
        data: {
          sourceUrl: imported.data.sourceUrl,
          blocksAdded: added,
          sourceItemsSkipped: imported.data.skipped,
          profileDetailsImported: input.includeProfile ?? false,
          ...result.data,
        },
      }
    : result;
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
        ...(await pageAddress(resolved.page.id, resolved.page.username)),
        published: false,
        revision: saved.revision,
      },
    };
  const address = await pageAddress(resolved.page.id, resolved.page.username);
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
        ...address,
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
                unlockPost: block.data.unlockPost ?? null,
                promoCode: block.data.promoCode ?? null,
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
    promoCode?: string;
    unlockPost?: string;
    group?: string;
    publish?: boolean;
  },
): Promise<AgentResult<unknown>> {
  if (input.unlockPost && input.promoCode)
    return fail("Choose either unlockPost or promoCode, not both.");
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
        ...(input.unlockPost ? { unlockPost: input.unlockPost } : {}),
        ...(input.promoCode?.trim() ? { promoCode: input.promoCode.trim() } : {}),
        ...(groupId ? { groupId } : {}),
      },
    });
    const valid = safeMigrateProfileDocument(document);
    return valid.success ? null : valid.error;
  });
  return result.ok ? { ok: true, data: { id, ...result.data } } : result;
}

export async function setLinkGate(
  userId: string,
  input: {
    page?: string;
    id: string;
    unlockPost?: string;
    promoCode?: string;
    clear?: boolean;
    publish?: boolean;
  },
): Promise<AgentResult<unknown>> {
  const { id, unlockPost, promoCode, clear } = input;
  if ([unlockPost, promoCode, clear].filter(Boolean).length !== 1)
    return fail("Supply exactly one of unlockPost, promoCode or clear: true.");
  const result = await editDraft(userId, input.page, input.publish, (document) => {
    const block = document.blocks.find((item) => item.id === id);
    if (block?.type !== "link") return `No link with id "${id}" on this page.`;
    delete block.data.unlockPost;
    delete block.data.promoCode;
    if (unlockPost) block.data.unlockPost = unlockPost;
    if (promoCode) block.data.promoCode = promoCode;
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
  const pauseOnly =
    input.active === false && input.title === undefined && input.destination === undefined;
  if (!pauseOnly && !(await hasPaidAccess(userId)))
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
    .where(
      and(
        eq(shortLinks.id, input.id),
        eq(shortLinks.profileId, resolved.page.id),
        pauseOnly
          ? ownedProfileExists(userId, resolved.page.id)
          : writableProfileExists(userId, resolved.page.id, profileHasPaidAccess()),
      ),
    )
    .returning({ id: shortLinks.id, slug: shortLinks.slug });
  if (!updated.length) return fail("Short link not found on this page.", 404);
  return { ok: true, data: { ...updated[0], ...values } };
}
