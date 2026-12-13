import { DashboardNumber } from "@/components/dashboard-number";
import { analyticsComparison } from "@/lib/profile/analytics-period";
import type { AnalyticsSummary } from "./actions";

type Traffic = Pick<AnalyticsSummary, "views30d" | "clicks30d"> &
  Partial<Pick<AnalyticsSummary, "previous" | "shortLinkRedirects">>;

export function TrafficOverview({ traffic }: { traffic: Traffic | null }) {
  const {
    views30d: views = 0,
    clicks30d: clicks = 0,
    previous,
    shortLinkRedirects,
  } = traffic ?? {};
  const total = views + clicks;
  const metrics = [
    { label: "Page views", value: views, color: "bg-accent", prior: previous?.views },
    { label: "Link clicks", value: clicks, color: "bg-ink/45", prior: previous?.clicks },
  ];
  return (
    <article className="min-w-0 rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold tracking-tight">Overview</h2>
        {shortLinkRedirects === undefined && (
          <span className="text-xs text-muted-foreground">Last 30 days</span>
        )}
      </div>
      <div className="relative mx-auto my-6 max-w-64">
        <svg viewBox="0 0 240 120" fill="none" strokeWidth="21" aria-hidden="true">
          <path
            d="M12 120a108 108 0 0 1 216 0"
            stroke={total ? "var(--ink)" : "var(--line)"}
            opacity={total ? 0.45 : 1}
          />
          {views > 0 && (
            <path
              d="M12 120a108 108 0 0 1 216 0"
              pathLength="100"
              stroke="var(--accent)"
              strokeDasharray={`${(100 * views) / total} 100`}
            />
          )}
        </svg>
        <div className="absolute inset-x-0 bottom-0 text-center">
          <p className="text-2xl font-semibold tracking-tight tabular-nums">
            {traffic ? <DashboardNumber value={total} animateOnMount /> : "—"}
          </p>
          <p className="text-xs text-muted-foreground">Profile events</p>
        </div>
      </div>
      <dl className="divide-y divide-line text-sm">
        {metrics.map(({ label, value, color, prior }) => (
          <div key={label} className="grid grid-cols-[1fr_auto] items-center gap-1 py-3">
            <dt className="flex items-center gap-2">
              <span className={`size-2.5 rounded-sm ${color}`} />
              {label}
            </dt>
            <dd className="font-semibold tabular-nums">
              {traffic ? <DashboardNumber value={value} /> : "—"}
            </dd>
            {prior !== undefined && (
              <dd className="col-span-2 text-xs text-muted-foreground">
                {analyticsComparison(value, prior)} ({prior.toLocaleString("en-US")})
              </dd>
            )}
          </div>
        ))}
        <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 py-3">
          <dt>
            Click rate <span className="text-xs text-muted-foreground">(clicks ÷ views)</span>
          </dt>
          <dd className="font-semibold">
            {views ? (
              <DashboardNumber value={(100 * clicks) / views} decimals={1} suffix="%" />
            ) : (
              "—"
            )}
          </dd>
        </div>
        {shortLinkRedirects !== undefined && (
          <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 pt-3">
            <dt>Short link redirects</dt>
            <dd className="font-semibold">
              <DashboardNumber value={shortLinkRedirects} />
            </dd>
          </div>
        )}
      </dl>
      {!traffic && <p className="text-xs text-muted-foreground">Page analytics unavailable</p>}
    </article>
  );
}
