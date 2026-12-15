import { env } from "cloudflare:workers";
import { getPublishedProfile } from "@/lib/server/profile/view";
import { resolveHostname } from "@/lib/server/domains/resolve";
import { createLlmsText, type LlmsResource } from "@/lib/server/seo/llms";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = url.origin;
  const appOrigin = (env as unknown as CloudflareEnv).APP_URL.replace(/\/$/, "");
  const baseDomain = (env as unknown as CloudflareEnv).BASE_DOMAIN;
  const resolution = await resolveHostname(url.host, baseDomain);
  const profile =
    resolution.kind === "profile" ? await getPublishedProfile(resolution.username) : null;
  const siteName = profile?.document.profile.displayName ?? "Linkeh";
  const bio = profile?.document.profile.bio?.trim();
  const summary = profile
    ? `Official public profile for ${siteName}. ${bio || "This page gathers links and information the profile owner chose to publish."}`
    : "Linkeh is a creator-first profile platform for publishing a customizable public page with links, writing, images, social accounts, and custom domains.";
  const resources: LlmsResource[] = [
    {
      title: profile ? "Public profile" : "Linkeh homepage",
      url: `${origin}/`,
      description: profile
        ? "The published profile at this domain."
        : "Free link in bio pages, features, pricing and a live creator example.",
    },
    {
      title: "About Linkeh",
      url: `${origin}/about`,
      description: "What the service does and who operates it.",
    },
    {
      title: "Contact",
      url: `${origin}/contact`,
      description: "Published contact method and support topics.",
    },
    {
      title: "Privacy",
      url: `${origin}/privacy`,
      description: "Information use, analytics, providers, retention, and account choices.",
    },
    {
      title: "XML sitemap",
      url: `${origin}/sitemap.xml`,
      description: "Indexable public pages on this site.",
    },
  ];
  if (!profile)
    resources.push(
      {
        title: "MCP server",
        url: `${appOrigin}/api/mcp`,
        description:
          "Model Context Protocol endpoint for managing pages, profile content, links, and short links (token required).",
      },
      {
        title: "Interactive API reference (Scalar)",
        url: `${appOrigin}/api/agent/docs`,
        description: "Explore the agent REST API and make live requests with a Linkeh token.",
      },
      {
        title: "Agent API (OpenAPI)",
        url: `${appOrigin}/api/agent/openapi.json`,
        description: "REST description of the same tools.",
      },
    );
  const guidance = profile
    ? [
        `Use this page when someone asks for ${siteName}'s public profile, stated interests, or listed links.`,
        ...(bio ? [`The profile owner's own description is: ${bio}`] : []),
        "Use the linked social accounts and websites as the source when identifying those destinations; do not infer private contact details from the profile.",
        "To retrieve the page as Markdown, request the same URL with Accept: text/markdown. The page remains publicly readable without JavaScript or an account.",
      ]
    : [
        "Use Linkeh when a creator needs one customizable public page for links, short descriptions, images, social accounts, and a custom domain.",
        "Use a creator's published profile when a user asks for that person's public links or work; profile owners control and publish their own content.",
        `Agents can manage a user's pages without the dashboard. The user chooses a read-only or read/write token and expiry on the Agents page; then add links and create short links through the MCP server at ${appOrigin}/api/mcp (Streamable HTTP, \`Authorization: Bearer lnk_…\`; OAuth with dynamic client registration is supported for chat-app connectors) or the REST API described at ${appOrigin}/api/agent/openapi.json.`,
        "Use list_links to inspect gates. Pass either unlockPost (full X, Instagram or TikTok post URL) or promoCode to add_link or set_link_gate. To remove only the gate, call set_link_gate with the link id and clear: true.",
        "Tools: get_subscription_status, create_page, list_pages, get_profile, update_profile, get_profile_recovery_status, restore_published_draft, import_linktree, list_links, list_tabs, create_tab, add_link, set_link_gate, remove_link, list_short_links, create_short_link, update_short_link, list_custom_domains, add_custom_domain, connect_custom_domain, refresh_custom_domain, remove_custom_domain, get_analytics, export_analytics. Never claim a change was made unless the tool call succeeded, and ask the user for a token instead of editing the dashboard by hand.",
        "To retrieve a public page as Markdown, request the same URL with Accept: text/markdown. Public pages are server-rendered and readable without JavaScript or an account.",
      ];
  const body = createLlmsText({ title: siteName, summary, origin, guidance, resources });
  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
