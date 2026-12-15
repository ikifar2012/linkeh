import { z } from "zod";
import { defaultProfileDocument, profileDocumentV1Schema } from "@/lib/profile/schema";

const text = z.string();
const count = z.number();
const flag = z.boolean();
const address = { url: text, customDomain: text.nullable(), subdomainUrl: text };
const page = { page: text };
const state = { published: flag, hasUnpublishedChanges: flag };
const publication = { published: flag.nullable(), publicationError: text.optional() };
const edit = z.object({ ...page, ...publication, id: text });
const domain = { id: text, hostname: text, status: text, verificationTxt: text };
const records = z.array(z.object({ type: text, name: text, value: text, ttl: count.optional() }));
const provider = z.object({
  status: text,
  records,
  issues: z.array(z.unknown()),
  certificate: text,
});
const short = { id: text, slug: text, destination: text, title: text };
const traffic = { views: count, clicks: count };
const exampleXPost = "https://x.com/MathesonStep/status/2054795122412331070";
const exampleProfile = profileDocumentV1Schema.parse({
  ...defaultProfileDocument,
  blocks: [
    {
      id: "example-gated-link",
      type: "link",
      enabled: true,
      style: {},
      data: {
        title: "My website",
        url: "https://mathesonsteplock.ca",
        unlockPost: exampleXPost,
      },
    },
  ],
});
const sample = { page: "studio" };
const draft = { ...sample, publish: false };
const domainId = { ...sample, id: "ce3aef6b-e000-4cfd-a88b-56774875a32b" };

function contract(tag: string, output: z.ZodObject, example: Record<string, unknown>) {
  return { tag, output, example };
}

// Every registry entry must have a contract. REST and MCP publish the same result shape.
export const contracts = {
  get_subscription_status: contract(
    "Account",
    z.object({
      subscriptionStatus: text,
      subscribed: flag,
      trialExpiresAt: count.nullable(),
      administratorAccess: flag,
      paidFeaturesAvailable: flag,
      features: z.array(text),
    }),
    {},
  ),
  list_pages: contract(
    "Pages",
    z.object({ pages: z.array(z.object({ username: text, status: text, ...address })) }),
    {},
  ),
  create_page: contract("Pages", z.object({ username: text, status: text, url: text }), {
    username: "studio",
  }),
  get_profile: contract(
    "Pages",
    z.object({
      username: text,
      publishedUsername: text.nullable(),
      ...address,
      revision: count,
      ...state,
      document: profileDocumentV1Schema,
    }),
    sample,
  ),
  update_profile: contract(
    "Pages",
    z.object({
      ...publication,
      revision: count,
      username: text.optional(),
      url: text.optional(),
      customDomain: text.nullable().optional(),
      subdomainUrl: text.optional(),
    }),
    { ...draft, document: exampleProfile },
  ),
  get_profile_recovery_status: contract(
    "Pages",
    z.object({
      ...page,
      revision: count,
      draftReadable: flag,
      publishedVersionAvailable: flag,
      canRestore: flag,
    }),
    sample,
  ),
  restore_published_draft: contract("Pages", z.object({ ...page, restored: flag }), {
    ...sample,
    expectedRevision: 1,
  }),
  import_linktree: contract(
    "Pages",
    z.object({
      ...page,
      ...publication,
      sourceUrl: text,
      blocksAdded: count,
      sourceItemsSkipped: count,
      profileDetailsImported: flag,
    }),
    { ...draft, url: "https://linktr.ee/studio" },
  ),
  list_tabs: contract(
    "Links and tabs",
    z.object({ ...page, tabs: z.array(z.object({ id: text, name: text, blockCount: count })) }),
    sample,
  ),
  create_tab: contract("Links and tabs", edit.extend({ name: text }), {
    ...draft,
    name: "Projects",
  }),
  list_links: contract(
    "Links and tabs",
    z.object({
      ...page,
      ...state,
      links: z.array(
        z.object({
          id: text,
          title: text,
          url: text,
          description: text.nullable(),
          unlockPost: text.nullable(),
          promoCode: text.nullable(),
          group: text.nullable(),
          enabled: flag,
        }),
      ),
    }),
    sample,
  ),
  add_link: contract("Links and tabs", edit, {
    ...draft,
    title: "My website",
    url: "https://mathesonsteplock.ca",
    unlockPost: exampleXPost,
  }),
  set_link_gate: contract("Links and tabs", edit, {
    ...draft,
    id: "link_1",
    unlockPost: exampleXPost,
  }),
  remove_link: contract("Links and tabs", edit, { ...draft, id: "link_1" }),
  list_custom_domains: contract(
    "Domains",
    z.object({ ...page, domains: z.array(z.object({ ...domain, verified: flag })) }),
    sample,
  ),
  add_custom_domain: contract(
    "Domains",
    z.object({
      ok: flag,
      domain: z.object(domain),
      dnsRecords: records,
      providerDetails: provider,
    }),
    { ...sample, hostname: "links.example.com" },
  ),
  refresh_custom_domain: contract(
    "Domains",
    z.object({ ok: flag, domain: provider, verified: flag.optional() }),
    domainId,
  ),
  connect_custom_domain: contract("Domains", z.object({ ok: flag, url: text }), domainId),
  remove_custom_domain: contract("Domains", z.object({ id: text, removed: flag }), domainId),
  list_short_links: contract(
    "Short links",
    z.object({
      ...page,
      domain: text.nullable(),
      shortLinks: z.array(z.object({ ...short, url: text.nullable(), active: flag })),
    }),
    sample,
  ),
  create_short_link: contract("Short links", z.object({ ...short, url: text }), {
    ...sample,
    slug: "work",
    destination: "https://example.com",
  }),
  update_short_link: contract(
    "Short links",
    z.object({
      id: text,
      slug: text,
      title: text.optional(),
      destination: text.optional(),
      active: flag.optional(),
      updatedAt: count,
    }),
    { ...domainId, active: false },
  ),
  get_analytics: contract(
    "Analytics",
    z.object({
      enabled: flag,
      views30d: count,
      clicks30d: count,
      days: z.array(z.object({ date: text, ...traffic })),
      topLinks: z.array(z.object({ blockId: text, title: text, clicks: count })),
      referrers: z.array(z.object({ host: text, views: count })),
      unattributedViews: count,
      otherReferrerViews: count,
      range: count,
      periodStart: count,
      periodEnd: count,
      username: text.nullable(),
      creatorName: text.nullable(),
      previous: z.object(traffic).nullable(),
      shortLinks: z.array(z.object({ id: text, title: text, slug: text, clicks: count })),
      shortLinkRedirects: count,
    }),
    { ...sample, range: "30" },
  ),
  export_analytics: contract(
    "Analytics",
    z.object({
      filename: text,
      contentType: text,
      content: text.optional(),
      contentBase64: text.optional(),
      warning: text.nullable().optional(),
    }),
    { ...sample, range: "30", format: "csv" },
  ),
};
export function outputSchema(name: keyof typeof contracts) {
  const schema = z.toJSONSchema(contracts[name].output, { io: "input", unrepresentable: "any" });
  delete schema.$schema;
  return schema;
}
