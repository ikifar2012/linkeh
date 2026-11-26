import Link from "next/link";
import LockKeyhole from "lucide-react/icons/lock-keyhole";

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
    <section className="relative mt-6 overflow-hidden rounded-2xl border border-line bg-surface">
      <div
        aria-hidden="true"
        className="pointer-events-none select-none p-5 opacity-55 blur-[4px] sm:p-8"
      >
        <div className="flex items-center justify-between border-b border-line pb-5">
          <div>
            <p className="text-sm text-muted-foreground">Creator studio</p>
            <p className="mt-1 text-2xl font-semibold">{content.label}</p>
          </div>
          <span className="rounded-lg bg-accent px-4 py-2 text-sm text-accent-contrast">
            Manage
          </span>
        </div>
        {feature === "analytics" ? (
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {["Page views", "Link clicks", "Top referrer"].map((label, index) => (
              <div key={label} className="rounded-xl border border-line p-5">
                <p className="text-sm text-muted-foreground">{label}</p>
                <p className="mt-4 text-3xl font-semibold">{["1,248", "386", "Social"][index]}</p>
              </div>
            ))}
            <div className="h-40 rounded-xl border border-line p-5 sm:col-span-3">
              <p className="text-sm">Activity over time</p>
              <div className="mt-6 flex h-16 items-end gap-3">
                {[35, 52, 43, 68, 57, 83, 72, 100, 80, 94].map((height, index) => (
                  <div
                    key={index}
                    className="flex-1 rounded-t bg-accent"
                    style={{ height: `${height}%` }}
                  />
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            <div className="rounded-xl border border-line p-5">
              <p className="text-sm text-muted-foreground">
                {feature === "domains" ? "Your domain" : "Your short link"}
              </p>
              <p className="mt-3 text-lg font-medium">
                {feature === "domains" ? "yourdomain.ca" : "yourdomain.ca/your-link"}
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                {feature === "domains" ? "Connected and ready" : "Your destination · 128 clicks"}
              </p>
            </div>
            <div className="h-24 rounded-xl border border-line" />
          </div>
        )}
      </div>
      <div className="absolute inset-0 flex items-center justify-center bg-canvas/45 p-4">
        <div className="w-full max-w-md rounded-xl border border-line bg-surface p-6 text-center shadow-lg sm:p-8">
          <LockKeyhole size={20} className="mx-auto text-muted-foreground" aria-hidden="true" />
          <h2 className="mt-4 text-xl font-semibold tracking-tight">{content.title}</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{content.description}</p>
          <p className="mt-3 text-xs text-muted-foreground">Preview uses example data.</p>
          <Link
            href="/dashboard/billing"
            className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-accent px-5 text-sm font-medium text-accent-contrast"
          >
            View subscription
          </Link>
          <p className="mt-3 text-xs text-muted-foreground">CA$3.50/month or CA$37.58/year</p>
        </div>
      </div>
    </section>
  );
}
