import type { contracts } from "./contracts";
import type { AgentIdentity } from "./tokens";
import { z } from "zod";
import * as ops from "@/lib/server/agents/operations";
import { profileDocumentV1Schema, promoCodeSchema, unlockPostSchema } from "@/lib/profile/schema";

const gateFields = {
  unlockPost: unlockPostSchema
    .optional()
    .describe(
      "Full X, Instagram or TikTok post URL. Share parameters are stripped before saving. Visitors must paste a matching share link.",
    ),
  promoCode: promoCodeSchema
    .optional()
    .describe("Code visitors must copy before continuing to the destination."),
};

const page = z
  .string()
  .max(60)
  .optional()
  .describe("Username of the page. Optional when the account has only one page.");
const publish = z
  .boolean()
  .optional()
  .describe(
    "Publish immediately. Defaults to true for pages that are already published and false for never-published drafts.",
  );

type AgentMethod = { method: "GET"; readOnly: true } | { method: "POST"; readOnly: boolean };
export type AgentTool = AgentMethod & {
  name: keyof typeof contracts;
  title: string;
  description: string;

  input: z.ZodObject<z.ZodRawShape>;
  run: (userId: string, input: never) => Promise<ops.AgentResult<unknown>>;
};

function tool<S extends z.ZodRawShape>(
  definition: Omit<AgentTool, "input" | "run"> &
    AgentMethod & {
      input: z.ZodObject<S>;
      run: (userId: string, input: z.infer<z.ZodObject<S>>) => Promise<ops.AgentResult<unknown>>;
    },
): AgentTool {
  return definition as unknown as AgentTool;
}

export const agentTools: AgentTool[] = [
  tool({
    name: "get_subscription_status",
    title: "Get subscription status",
    description:
      "Read subscription/trial status and whether paid features such as custom domains, short links, and analytics are available. This does not open billing or change a subscription.",
    method: "GET",
    readOnly: true,
    input: z.object({}),
    run: (userId) => ops.subscriptionStatus(userId),
  }),
  tool({
    name: "create_page",
    title: "Create page",
    description:
      "Create a new Linkeh page with the requested username. The new page starts as an unpublished draft.",
    method: "POST",
    readOnly: false,
    input: z.object({
      username: z.string().trim().min(1).max(30).describe("Username for the new page."),
    }),
    run: (userId, input) => ops.createPage(userId, input.username),
  }),
  tool({
    name: "list_custom_domains",
    title: "List custom domains",
    description:
      "List a page's custom domains with their Linkeh connection status and DNS ownership verification status.",
    method: "GET",
    readOnly: true,
    input: z.object({ page }),
    run: (userId, input) => ops.listCustomDomains(userId, input.page),
  }),
  tool({
    name: "get_analytics",
    title: "Get page analytics",
    description:
      "Read the dashboard analytics report for a page: views and clicks over time, previous-period comparison, top link and social clicks, referrers, and short-link redirects. Requires an eligible plan. Use range 7, 30, or 90, or provide both from and to dates within the last 90 days.",
    method: "GET",
    readOnly: true,
    input: z
      .object({
        page,
        range: z
          .enum(["7", "30", "90"])
          .optional()
          .describe("Number of days: 7, 30, or 90. Defaults to 30."),
        from: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional()
          .describe("Custom range start date in UTC (YYYY-MM-DD)."),
        to: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional()
          .describe("Custom range end date in UTC (YYYY-MM-DD)."),
      })
      .refine(
        (input) => Boolean(input.from) === Boolean(input.to),
        "Provide both from and to dates.",
      ),
    run: (userId, input) => ops.getAnalytics(userId, input),
  }),
  tool({
    name: "export_analytics",
    title: "Export analytics report",
    description:
      "Export the dashboard analytics report as CSV or PDF for a 7-, 30-, or 90-day range, or custom dates within the last 90 days. CSV content is returned as text; PDF content is base64 encoded.",
    method: "POST",
    readOnly: true,
    input: z
      .object({
        page,
        range: z.enum(["7", "30", "90"]).optional(),
        from: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional(),
        to: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional(),
        format: z.enum(["csv", "pdf"]),
      })
      .refine(
        (input) => Boolean(input.from) === Boolean(input.to),
        "Provide both from and to dates.",
      ),
    run: (userId, input) => ops.exportAnalytics(userId, input),
  }),
  tool({
    name: "add_custom_domain",
    title: "Add custom domain",
    description:
      "Add a custom domain to a page and return the DNS records and ownership TXT value needed to connect it. The user must configure those DNS records; adding the domain does not prove ownership or activate it. Requires an eligible plan.",
    method: "POST",
    readOnly: false,
    input: z.object({
      page,
      hostname: z
        .string()
        .trim()
        .min(1)
        .max(253)
        .describe("Bare domain hostname, such as example.com."),
    }),
    run: (userId, input) => ops.addCustomDomain(userId, input),
  }),
  tool({
    name: "refresh_custom_domain",
    title: "Check custom domain status",
    description:
      "Recheck DNS ownership and provider connection status after the user configures the records returned by add_custom_domain.",
    method: "POST",
    readOnly: false,
    input: z.object({
      page,
      id: z
        .string()
        .uuid()
        .describe("Domain id returned by list_custom_domains or add_custom_domain."),
    }),
    run: (userId, input) => ops.refreshCustomDomain(userId, input),
  }),
  tool({
    name: "connect_custom_domain",
    title: "Start automatic domain connection",
    description:
      "Start Linkeh's automatic DNS connection flow for an unverified custom domain. Returns a setup URL when the domain provider supports it; otherwise use the DNS records from add_custom_domain.",
    method: "POST",
    readOnly: false,
    input: z.object({ page, id: z.string().uuid() }),
    run: (userId, input) => ops.connectCustomDomain(userId, input),
  }),
  tool({
    name: "remove_custom_domain",
    title: "Remove custom domain",
    description:
      "Disconnect and remove a custom domain from a page. The domain must belong to the selected page.",
    method: "POST",
    readOnly: false,
    input: z.object({ page, id: z.string().uuid() }),
    run: (userId, input) => ops.removeCustomDomain(userId, input),
  }),
  tool({
    name: "list_pages",
    title: "List pages",
    description: "List the Linkeh pages owned by the authenticated account.",
    method: "GET",
    readOnly: true,
    input: z.object({}),
    run: (userId) => ops.listPages(userId),
  }),
  tool({
    name: "get_profile",
    title: "Get page profile",
    description:
      "Read a page's complete editable profile document, including profile details, theme, groups, and content blocks.",
    method: "GET",
    readOnly: true,
    input: z.object({ page }),
    run: (userId, input) => ops.getProfile(userId, input.page),
  }),
  tool({
    name: "get_profile_recovery_status",
    title: "Get profile recovery status",
    description:
      "Check whether a page draft is damaged and whether its published version can be restored. Returns the current revision needed by restore_published_draft.",
    method: "GET",
    readOnly: true,
    input: z.object({ page }),
    run: (userId, input) => ops.getProfileRecoveryStatus(userId, input.page),
  }),
  tool({
    name: "restore_published_draft",
    title: "Restore published draft",
    description:
      "Restore a page's last published document over a damaged draft using the expected revision from get_profile_recovery_status. Only works when the draft is unreadable and a valid published version is available.",
    method: "POST",
    readOnly: false,
    input: z.object({ page, expectedRevision: z.number().int().positive() }),
    run: (userId, input) => ops.restorePublishedDraft(userId, input),
  }),
  tool({
    name: "update_profile",
    title: "Update page profile",
    description:
      "Replace a page's editable profile document and optionally change its username. Send the complete document returned by get_profile; publishing also publishes all draft changes. A publicationError means the draft was saved but publication failed or is uncertain; do not retry the mutation.",
    method: "POST",
    readOnly: false,
    input: z.object({
      page,
      username: z.string().trim().min(1).max(30).optional(),
      document: profileDocumentV1Schema,
      publish,
    }),
    run: (userId, input) => ops.updateProfile(userId, input),
  }),
  tool({
    name: "import_linktree",
    title: "Import Linktree profile",
    description:
      "Fetch a public Linktree profile and add its supported links, headings, and social links to a Linkeh page. Optionally import non-empty display name, bio, and avatar fields. Duplicate URLs are skipped; publishing follows the standard draft behavior.",
    method: "POST",
    readOnly: false,
    input: z.object({
      page,
      url: z.string().trim().min(1).max(2048).describe("Public Linktree URL or username."),
      includeProfile: z
        .boolean()
        .optional()
        .describe("Also import non-empty display name, bio, and avatar."),
      publish,
    }),
    run: (userId, input) => ops.importLinktree(userId, input),
  }),
  tool({
    name: "list_links",
    title: "List page links",
    description:
      "List the links on a user's link page, including each link's id, group, unlockPost and promoCode (null when unset), and whether unpublished changes exist.",
    method: "GET",
    readOnly: true,
    input: z.object({ page }),
    run: (userId, input) => ops.listLinks(userId, input.page),
  }),
  tool({
    name: "list_tabs",
    title: "List page tabs",
    description:
      "List a page's tabs (link groups), including their ids, names, and the number of links or headings in each tab.",
    method: "GET",
    readOnly: true,
    input: z.object({ page }),
    run: (userId, input) => ops.listTabs(userId, input.page),
  }),
  tool({
    name: "create_tab",
    title: "Create page tab",
    description:
      "Create an empty tab (link group) on a page. You can then place links or headings in it by using the tab id in update_profile or the tab name as the group in add_link. Publishing also publishes any other pending draft changes.",
    method: "POST",
    readOnly: false,
    input: z.object({
      page,
      name: z.string().trim().min(1).max(40).describe("Name shown for the new tab."),
      publish,
    }),
    run: (userId, input) => ops.createTab(userId, input),
  }),
  tool({
    name: "add_link",
    title: "Add link to page",
    description:
      "Add a link button to the end of a user's link page. Optionally set either unlockPost for a social post share link or promoCode for a code to copy. Publishing also publishes any other pending draft changes. A publicationError means the draft was saved but publication failed or is uncertain; do not retry the mutation.",
    method: "POST",
    readOnly: false,
    input: z.object({
      page,
      title: z.string().trim().min(1).max(120).describe("Button label shown to visitors."),
      url: z.string().max(2048).describe("Full HTTP or HTTPS destination."),
      description: z.string().max(240).optional().describe("Optional short caption."),
      ...gateFields,
      group: z
        .string()
        .trim()
        .max(40)
        .optional()
        .describe("Link group name; an existing group is reused and a missing one is created."),
      publish,
    }),
    run: (userId, input) => ops.addLink(userId, input),
  }),
  tool({
    name: "set_link_gate",
    title: "Change a link’s copy requirement",
    description:
      "Replace the gate on an existing link by ID. Supply exactly one of unlockPost, promoCode or clear: true. Other link settings are preserved. Publishing includes all draft changes. Do not retry if publicationError is returned.",
    method: "POST",
    readOnly: false,
    input: z.object({
      page,
      id: z.string().min(1).max(80),
      ...gateFields,
      clear: z.literal(true).optional().describe("Remove the gate and keep the link."),
      publish,
    }),
    run: (userId, input) => ops.setLinkGate(userId, input),
  }),
  tool({
    name: "remove_link",
    title: "Remove link from page",
    description:
      "Remove a link from a user's link page by the id returned from list_links or add_link. A publicationError means the draft was saved but publication failed or is uncertain; do not retry the mutation.",
    method: "POST",
    readOnly: false,
    input: z.object({ page, id: z.string().min(1).max(80), publish }),
    run: (userId, input) => ops.removeLink(userId, input),
  }),
  tool({
    name: "list_short_links",
    title: "List short links",
    description: "List a page's short links and the custom domain they are served from.",
    method: "GET",
    readOnly: true,
    input: z.object({ page }),
    run: (userId, input) => ops.listShortLinks(userId, input.page),
  }),
  tool({
    name: "create_short_link",
    title: "Create short link",
    description:
      "Create a short link on the page's active custom domain. Requires a subscription or trial and a connected custom domain.",
    method: "POST",
    readOnly: false,
    input: z.object({
      page,
      slug: z
        .string()
        .min(3)
        .max(40)
        .describe("Ending of the short URL: 3–40 lowercase letters, numbers, or hyphens."),
      destination: z.string().max(2048).describe("Full HTTP or HTTPS destination."),
      title: z
        .string()
        .max(100)
        .optional()
        .describe("Optional label; defaults to the destination host."),
    }),
    run: (userId, input) => ops.createShortLink(userId, input),
  }),
  tool({
    name: "update_short_link",
    title: "Update short link",
    description:
      "Change a short link's destination, title, or active state using its id from list_short_links.",
    method: "POST",
    readOnly: false,
    input: z
      .object({
        page,
        id: z.string().min(1).max(80),
        destination: z.string().max(2048).optional(),
        title: z.string().trim().min(1).max(100).optional(),
        active: z.boolean().optional(),
      })
      .refine(
        (input) =>
          input.destination !== undefined ||
          input.title !== undefined ||
          input.active !== undefined,
        "Provide destination, title, or active.",
      ),
    run: (userId, input) => ops.updateShortLink(userId, input),
  }),
];

export function findAgentTool(name: string) {
  return agentTools.find((item) => item.name === name);
}

/** Validates input and runs a tool; shared by the REST and MCP transports. */
export async function runAgentTool(
  identity: AgentIdentity | string,
  name: string,
  input: unknown,
): Promise<ops.AgentResult<unknown>> {
  const definition = findAgentTool(name);
  if (!definition) return { ok: false, error: `Unknown tool "${name}".`, status: 404 };
  // A bare user ID carries no explicit grant to write.
  if ((typeof identity === "string" || identity.readOnly) && !definition.readOnly)
    return {
      ok: false,
      status: 403,
      error: "This token is read-only. Use a token with write access to make changes.",
    };
  const parsed = definition.input.strict().safeParse(input ?? {});
  if (!parsed.success)
    return {
      ok: false,
      error: parsed.error.issues
        .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
        .join("; "),
      status: 400,
    };
  return definition.run(
    typeof identity === "string" ? identity : identity.userId,
    parsed.data as never,
  );
}

export function toolJsonSchema(definition: AgentTool) {
  // MCP advertises the input accepted from the client. Some Zod inputs include
  // transforms (for example, URL normalization) that have no JSON Schema form;
  // Zod can still describe their input shape when asked for the input schema.
  const schema = z.toJSONSchema(definition.input.strict(), {
    io: "input",
    unrepresentable: "any",
  }) as Record<string, unknown>;
  delete schema.$schema;
  return schema;
}
