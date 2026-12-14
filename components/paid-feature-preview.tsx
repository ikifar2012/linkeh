import Link from "next/link";
import { TrafficOverview } from "@/app/dashboard/analytics/traffic-overview";
import { SetupProgress } from "@/components/domain-setup-progress";
import { ShortLinkDestination } from "@/components/short-link-destination";

const features = {
  analytics: {
    title: "See how your audience finds you",
    description: "Explore views, clicks, and the links bringing people to your page.",
    label: "Analytics",
  },
  shortlinks: {
    title: "Make every link easier to share",
    description: "Create short links on your domain and see where clicks come from.",
    label: "Short links",
  },
  domains: {
    title: "Bring your own domain",
    description: "Connect a domain you own and give your page a recognizable address.",
    label: "Custom domain",
  },
} as const;

export function PaidFeaturePreview({ feature }: { feature: keyof typeof features }) {
  const content = features[feature];
  return (
    <section className="mt-6 grid min-w-0 items-center gap-7 rounded-2xl border border-line bg-surface p-5 sm:p-8 lg:grid-cols-2 lg:gap-12">
      <div>
        <p className="text-sm text-muted-foreground">{content.label} · Subscription</p>
        <h2 className="mt-3 text-balance text-2xl font-semibold tracking-tight">{content.title}</h2>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">{content.description}</p>
        <Link
          href="/dashboard/billing"
          className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-accent px-5 text-sm font-medium text-accent-contrast"
        >
          View subscription
        </Link>
        <p className="mt-3 text-xs text-muted-foreground">CA$3.50/month or CA$30/year</p>
      </div>
      <figure className="min-w-0">
        <figcaption className="mb-3 text-xs text-muted-foreground">
          {content.label} preview · Example data
        </figcaption>
        {feature === "analytics" ? (
          <TrafficOverview traffic={{ views30d: 1248, clicks30d: 386 }} />
        ) : feature === "shortlinks" ? (
          <div className="grid gap-3 text-sm">
            <ShortLinkDestination address="links.example.com/video" target="youtube.com" />
            <ShortLinkDestination address="links.example.com/music" target="open.spotify.com" />
          </div>
        ) : (
          <div className="rounded-xl border border-line p-5">
            <SetupProgress step={1} />
            <p className="break-all font-medium">links.example.com</p>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Verify ownership with a DNS record, then connect your domain.
            </p>
          </div>
        )}
      </figure>
    </section>
  );
}
