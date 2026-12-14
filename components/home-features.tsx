import { LayoutPanelTopIcon } from "@/components/animated-icons/layout-panel-top";
import { PaletteIcon } from "@/components/animated-icons/palette";
import { BotIcon } from "@/components/animated-icons/bot";
import { ShieldCheckIcon } from "@/components/animated-icons/shield-check";
import { Link2Icon } from "@/components/animated-icons/link-2";
import { EarthIcon } from "@/components/animated-icons/earth";
import { ChartLineIcon } from "@/components/animated-icons/chart-line";
import { UserIcon } from "@/components/animated-icons/user";
import { SettingsIcon } from "@/components/animated-icons/settings";

const features = [
  [
    LayoutPanelTopIcon,
    "Links, photos and writing",
    "Arrange links, social icons, images, headings and text. Group links into tabs and add promo codes visitors can copy.",
  ],
  [
    PaletteIcon,
    "Your own design",
    "Choose fonts, colours and a photo backdrop. Set the button shape, finish and spacing, then fine-tune a group or a single link.",
  ],
  [
    UserIcon,
    "Multiple pages",
    "Keep personal projects and client work separate. Switch pages in one account and preview each draft before publishing.",
  ],
  [
    SettingsIcon,
    "Import and export",
    "Bring links over from Linktree, reorder them by dragging, or import and export your page as JSON.",
  ],
  [
    ShieldCheckIcon,
    "Passkey sign-in",
    "Sign in with your device or password manager. Verify a recovery email and name each passkey so you know which to remove.",
  ],
  [
    BotIcon,
    "Agent and API access",
    "Connect a compatible assistant through MCP or use the REST API to manage pages and links. Revoke access from your account.",
  ],
] as const;
const paid = [
  [
    EarthIcon,
    "Custom domains",
    "Connect a domain you own with guided DNS setup. Your original Linkeh address keeps working.",
  ],
  [
    Link2Icon,
    "Branded short links",
    "Choose a short path on your domain, update its destination later and pause redirects whenever you need.",
  ],
  [
    ChartLineIcon,
    "Analytics and reports",
    "Compare views, clicks, referrers and short link redirects by date. Download a PDF report or export CSV data.",
  ],
] as const;
export const homeDescription =
  "Build a free link in bio page with photos, social links and custom buttons. Import from Linktree, then add a custom domain, short links and analytics.";
export function HomeFeatures() {
  return (
    <div className="mx-auto max-w-6xl px-5 sm:px-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "WebSite",
                "@id": "https://linkeh.ca/#website",
                url: "https://linkeh.ca/",
                name: "Linkeh",
                publisher: { "@id": "https://linkeh.ca/#organization" },
              },
              {
                "@type": "WebApplication",
                "@id": "https://linkeh.ca/#app",
                url: "https://linkeh.ca/",
                name: "Linkeh",
                description: homeDescription,
                applicationCategory: "BusinessApplication",
                operatingSystem: "Web",
                publisher: { "@id": "https://linkeh.ca/#organization" },
                featureList: [...features, ...paid].map(([, title]) => title),
                offers: {
                  "@type": "Offer",
                  price: "0",
                  priceCurrency: "CAD",
                  name: "Free creator page",
                },
              },
            ],
          }).replace(/</g, "\\u003c"),
        }}
      />
      {([features, paid] as const).map((items, index) => (
        <section
          key={index}
          id={index ? "pricing" : "features"}
          aria-labelledby={index ? "plans-title" : "features-title"}
          className="border-t border-white/15 py-14 sm:py-20"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2
              id={index ? "plans-title" : "features-title"}
              className="max-w-2xl text-balance text-3xl font-semibold tracking-[-.05em] sm:text-5xl"
            >
              {index ? "One plan for all your pages" : "What’s included for free"}
            </h2>
            <p className="text-sm text-[#a9cdf7]">
              {index
                ? "CA$3.50/month or CA$30/year"
                : "Your own address at yourname.linkeh.ca"}
            </p>
          </div>
          <div className="mt-9 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:mt-12 lg:grid-cols-3">
            {items.map(([Icon, title, copy]) => (
              <div key={title}>
                <Icon size={23} aria-hidden="true" className="mb-4 text-[#a9cdf7]" />
                <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
                <p className="mt-2 text-pretty text-[15px] leading-6 text-white/65">{copy}</p>
              </div>
            ))}
          </div>
        </section>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-5 border-t border-white/15 py-10">
        <p className="text-2xl font-semibold tracking-tight">Choose your Linkeh address.</p>
        <a
          href="#start"
          className="inline-flex min-h-12 items-center rounded-full bg-white px-6 text-sm font-semibold text-black hover:bg-white/90"
        >
          Get started free
        </a>
      </div>
    </div>
  );
}
