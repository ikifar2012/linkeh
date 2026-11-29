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
    <section className="mt-6 grid overflow-hidden rounded-2xl border border-line bg-surface">
      <div
        aria-hidden="true"
        className="pointer-events-none col-start-1 row-start-1 min-w-0 select-none p-5 opacity-55 blur-[3px] sm:p-8"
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
            {["Page views", "Link clicks", "Click rate"].map((label, index) => (
              <div key={label} className="rounded-xl border border-line p-5">
                <p className="text-sm text-muted-foreground">{label}</p>
                <p className="mt-4 text-3xl font-semibold">{["1,248", "386", "30.9%"][index]}</p>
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
        ) : feature === "shortlinks" ? (
          <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(220px,320px)]">
            <div>
              <p className="text-lg font-semibold">Your links</p>
              {["Latest video", "My newsletter"].map((title, index) => (
                <div key={title} className="mt-3 rounded-xl border border-line p-5">
                  <p className="font-medium">{title}</p>
                  <p className="mt-2 text-sm text-muted-foreground">
                    yourdomain.ca/{index ? "newsletter" : "video"}
                  </p>
                  <p className="mt-3 text-sm text-muted-foreground">
                    {index ? "86" : "128"} clicks
                  </p>
                </div>
              ))}
            </div>
            <div className="rounded-xl border border-line p-5">
              <p className="font-semibold">Create a short link</p>
              {["Destination", "Title", "Link ending"].map((label) => (
                <div key={label} className="mt-4">
                  <p className="text-sm font-medium">{label}</p>
                  <div className="mt-2 h-10 rounded-lg border border-line bg-canvas" />
                </div>
              ))}
              <div className="mt-4 rounded-lg bg-accent px-4 py-3 text-center text-sm text-accent-contrast">
                Create short link
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            <div className="rounded-xl border border-line p-5">
              <p className="font-semibold">Make your page feel like yours.</p>
              <p className="mt-2 text-sm text-muted-foreground">
                Connect an address you own to your Linkeh page.
              </p>
            </div>
            <div className="rounded-xl border border-line p-5">
              <p className="text-xs text-muted-foreground">Step 1 of 3</p>
              <p className="mt-3 text-sm font-medium">Domain address</p>
              <div className="mt-2 rounded-lg border border-line bg-canvas p-3 text-sm text-muted-foreground">
                links.yourname.com
              </div>
              <div className="mt-4 inline-block rounded-lg bg-accent px-4 py-3 text-sm text-accent-contrast">
                Continue
              </div>
            </div>
          </div>
        )}
      </div>
      <div className="z-10 col-start-1 row-start-1 flex min-h-[26rem] items-center justify-center bg-canvas/35 p-4 sm:min-h-[30rem]">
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
          <p className="mt-3 text-xs text-muted-foreground">
            CA$3.50/month or CA$30/year · Save 28.6% yearly
          </p>
        </div>
      </div>
    </section>
  );
}
