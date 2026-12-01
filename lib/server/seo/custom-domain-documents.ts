export type TrustDocument = "about" | "contact" | "privacy";

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const privacyCopy = [
  "Linkeh is operated by Matheson Steplock in Toronto, Ontario. The service stores account and session information required to publish pages and provide sign-in, recovery, security, and billing features. Passkey private keys remain with the account holder's authenticator. A verified recovery email is used for account verification and recovery messages.",
  "Profile owners may add links, text, images, custom domains, and short links. Published pages and images are public and can be copied or shared by visitors. When analytics are enabled, Linkeh records page views, link clicks, daily short-link clicks, and referring domains. Analytics do not store visitor IP addresses, full referrer paths, or visitor fingerprints. Essential cookies support sign-in, security, page selection, and account recovery.",
  "Cloudflare provides hosting, storage, security, and domain services. Nightmail delivers verification and recovery emails, and Stripe processes subscription payments. Hark receives a new account's name and internal account identifier for operator signup notifications; the recovery email address is not sent to Hark. These providers receive information needed to operate their services and may process it outside your jurisdiction. Visitors can contact Linkeh to ask about personal information, request access or correction, or seek help with deletion. Account holders can download an export, clear analytics, or delete their account in settings. Backups, provider records, browser caches, and copies made by visitors may persist separately.",
];

export function renderTrustDocument(
  kind: TrustDocument,
  {
    origin,
    operator = "Matheson Steplock",
    email = "privacy@mathesonsteplock.ca",
  }: { origin: string; operator?: string; email?: string },
) {
  const escapedOrigin = escapeHtml(origin);
  const escapedEmail = escapeHtml(email);
  const content =
    kind === "about"
      ? {
          title: "About Linkeh",
          description: "About Linkeh and its public profile pages.",
          paragraphs: [
            `Linkeh is a creator-first profile platform operated by ${operator} in Toronto, Ontario. It gives people one public page for links, short descriptions, images, and social profiles they choose to share. A profile can use a Linkeh address or a connected custom domain, giving visitors a simple place to find a creator's public work.`,
            "Profile owners can arrange links, choose colours and typography, add written or visual sections, and publish changes when ready. Drafts stay separate from the published page. Visitors can read published pages without creating an account, and each link leads to the destination selected by its owner. Linkeh helps creators maintain their online presence while keeping their existing websites and services in place.",
            "The platform is suited to a personal landing page, a compact portfolio, or a maintained list of public projects and channels. It includes account and domain settings for page owners, public server-rendered profile pages, and a privacy notice describing the data used to operate the service. Read the privacy notice for details, or use the contact page for questions about Linkeh.",
          ],
        }
      : kind === "contact"
        ? {
            title: "Contact Linkeh",
            description: "Contact Linkeh about privacy, account access, billing, or domains.",
            paragraphs: [
              `For questions about Linkeh, privacy requests, account access, billing, or a custom domain, email the service operator, ${operator}. Include the page address or account email that helps identify the issue and describe what you were trying to do. Do not send a passkey, password, recovery code, payment-card number, or other authentication secret by email.`,
              `The published contact method is email: ${email}. For privacy, access, correction, or deletion requests, include enough information for the operator to understand the request while keeping account credentials private. Linkeh may need to verify identity before responding to a request about personal information.`,
              "Account owners can manage published pages, recovery email, analytics, and custom domains from their Linkeh dashboard. Public profile pages can be viewed without signing in. Linkeh does not provide a public phone support line or promise a response time. The privacy notice explains information use, service providers, retention, and available account choices.",
            ],
          }
        : {
            title: "Privacy at Linkeh",
            description: "How Linkeh uses and protects information.",
            paragraphs: privacyCopy,
          };
  const canonical = `${origin}/${kind}`;
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": "https://linkeh.ca/#organization",
    name: "Linkeh",
    url: "https://linkeh.ca/",
    email,
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "privacy and account support",
      email,
      url: "https://linkeh.ca/contact",
    },
    address: {
      "@type": "PostalAddress",
      addressLocality: "Toronto",
      addressRegion: "Ontario",
      addressCountry: "CA",
    },
  };
  const paragraphs = content.paragraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join("\n");

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(content.title)}</title><meta name="description" content="${escapeHtml(content.description)}"><link rel="canonical" href="${escapedOrigin}/${kind}"><meta property="og:type" content="website"><meta property="og:title" content="${escapeHtml(content.title)}"><meta property="og:description" content="${escapeHtml(content.description)}"><meta property="og:url" content="${escapeHtml(canonical)}"><meta property="og:image" content="https://linkeh.ca/linkeh-icon.png"><script type="application/ld+json">${JSON.stringify(structuredData).replace(/</g, "\\u003c")}</script><style>body{margin:0;background:#111318;color:#f6f3ed;font:16px/1.75 system-ui,sans-serif}main{box-sizing:border-box;max-width:48rem;margin:0 auto;padding:3rem 1.5rem}a{color:inherit}h1{font-size:2.5rem;line-height:1.1;letter-spacing:-.04em}p{color:#cbcbd0;margin:1.25rem 0}nav{font-size:.9rem;color:#cbcbd0}</style></head><body><main><nav><a href="${escapedOrigin}/">← Back home</a></nav><h1>${escapeHtml(content.title)}</h1>${paragraphs}<nav><a href="${escapedOrigin}/sitemap.xml">Sitemap</a> · <a href="${escapedOrigin}/llms.txt">Agent guide</a> · <a href="mailto:${escapedEmail}">Contact</a></nav></main></body></html>`;
}

export function renderNotFoundDocument(origin: string) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Page not found · Linkeh</title><meta name="robots" content="noindex,follow"><meta name="description" content="This public page was not found."></head><body><main><h1>Page not found</h1><p>This path does not identify a public page or active short link.</p><p>Browse the <a href="${escapeHtml(origin)}/sitemap.xml">sitemap</a> or read the <a href="${escapeHtml(origin)}/llms.txt">agent guide</a> to find public resources.</p></main></body></html>`;
}
