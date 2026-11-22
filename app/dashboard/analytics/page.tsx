import { redirect } from "next/navigation";
import { Eye, MousePointerClick, Percent } from "lucide-react";
import { loadAnalytics } from "./actions";

const number = (value: number) => value.toLocaleString("en-US");
const dateLabel = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en", { ...options, timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );

export default async function AnalyticsPage() {
  const summary = await loadAnalytics();
  if (!summary) redirect("/login?next=/dashboard/analytics");

  const peak = Math.max(1, ...summary.days.flatMap((day) => [day.views, day.clicks]));
  const clickRate = summary.views30d ? (summary.clicks30d / summary.views30d) * 100 : 0;
  const sourceTotal = summary.referrers.reduce((sum, source) => sum + source.views, 0);
  const sourceRows = [
    ...summary.referrers.map((source) => ({
      label: source.host,
      views: source.views,
      kind: "referrer" as const,
    })),
    ...(summary.otherReferrerViews > 0
      ? [{ label: "Other sources", views: summary.otherReferrerViews, kind: "other" as const }]
      : []),
    ...(summary.unattributedViews > 0
      ? [
          {
            label: "Direct or private",
            views: summary.unattributedViews,
            kind: "direct" as const,
          },
        ]
      : []),
  ];

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-6">
        <div>
          <p className="text-sm text-muted">Creator studio</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-[-.04em]">Analytics</h1>
          <p className="mt-2 max-w-xl text-sm leading-5 text-muted">
            A closer look at visits, link activity, and where people find your page.
          </p>
        </div>
        <div className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-line bg-surface px-3.5 text-sm font-medium">
          <span className="size-1.5 rounded-full bg-accent" aria-hidden="true" />
          Last 30 days
        </div>
      </header>

      <section aria-label="Performance summary" className="mt-6 grid gap-4 sm:grid-cols-3">
        <Metric
          label="Page views"
          value={number(summary.views30d)}
          detail="Total visits to your page"
          icon={<Eye size={17} aria-hidden="true" />}
        />
        <Metric
          label="Link clicks"
          value={number(summary.clicks30d)}
          detail="Clicks on links and social blocks"
          icon={<MousePointerClick size={17} aria-hidden="true" />}
        />
        <Metric
          label="Click rate"
          value={`${clickRate.toFixed(1)}%`}
          detail="Clicks ÷ page views"
          icon={<Percent size={17} aria-hidden="true" />}
        />
      </section>

      <section className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(280px,0.9fr)]">
        <article className="min-w-0 overflow-hidden rounded-xl border border-line bg-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold tracking-tight">Traffic over time</h2>
              <p className="mt-1 text-xs leading-5 text-muted">Daily views and link clicks</p>
            </div>
            <div
              className="flex min-h-5 items-center gap-4 text-xs text-muted"
              aria-label="Chart legend"
            >
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-sm bg-accent" aria-hidden="true" /> Views
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-sm bg-ink/25" aria-hidden="true" /> Clicks
              </span>
            </div>
          </div>

          {summary.views30d || summary.clicks30d ? (
            <>
              <div
                className="mt-6 flex h-52 items-end gap-[3px] border-b border-line sm:gap-1.5"
                aria-hidden="true"
              >
                {summary.days.map((day) => (
                  <div
                    key={day.date}
                    className="flex h-full min-w-0 flex-1 items-end justify-center gap-[2px]"
                    title={`${day.date}: ${number(day.views)} views, ${number(day.clicks)} clicks`}
                  >
                    <div
                      className="w-1/2 max-w-3 rounded-t-sm bg-accent"
                      style={{
                        height: `${day.views ? Math.max(2, (day.views / peak) * 100) : 0}%`,
                      }}
                    />
                    <div
                      className="w-1/2 max-w-3 rounded-t-sm bg-ink/25"
                      style={{
                        height: `${day.clicks ? Math.max(2, (day.clicks / peak) * 100) : 0}%`,
                      }}
                    />
                  </div>
                ))}
              </div>
              <div className="mt-3 flex justify-between text-xs text-muted" aria-hidden="true">
                <span>
                  {summary.days[0] &&
                    dateLabel(summary.days[0].date, { month: "short", day: "numeric" })}
                </span>
                <span>
                  {summary.days[Math.floor(summary.days.length / 2)] &&
                    dateLabel(summary.days[Math.floor(summary.days.length / 2)].date, {
                      month: "short",
                      day: "numeric",
                    })}
                </span>
                <span>
                  {summary.days.at(-1) &&
                    dateLabel(summary.days.at(-1)!.date, { month: "short", day: "numeric" })}
                </span>
              </div>
              <ul className="sr-only" aria-label="Daily views and clicks">
                {summary.days.map((day) => (
                  <li key={day.date}>
                    {day.date}: {day.views} views, {day.clicks} clicks
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <EmptyState>
              Daily activity will show up here after visitors open your published page.
            </EmptyState>
          )}
          <p className="mt-5 border-t border-line pt-4 text-xs leading-5 text-muted">
            Counts are events, not unique people. Tracking may miss visits when blocked. Dates use
            UTC; first and last days may be partial.
          </p>
        </article>

        <article className="min-w-0 overflow-hidden rounded-xl border border-line bg-surface p-5 sm:p-6">
          <div>
            <h2 className="text-sm font-semibold tracking-tight">Where visitors came from</h2>
            <p className="mt-1 text-xs leading-5 text-muted">Referring sites · last 30 days</p>
          </div>
          {sourceRows.length ? (
            <ol className="mt-5 max-h-[252px] space-y-4 overflow-y-auto pr-1">
              {sourceRows.map((source) => {
                const share = summary.views30d
                  ? Math.round((source.views / summary.views30d) * 100)
                  : 0;
                return (
                  <li key={source.kind + source.label}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="min-w-0 truncate" title={source.label}>
                        {source.label}
                      </span>
                      <span className="shrink-0 tabular-nums text-muted">
                        {number(source.views)} <span className="text-xs">· {share}%</span>
                      </span>
                    </div>
                    <div
                      className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-raised"
                      role="img"
                      aria-label={`${source.label}: ${share}% of page views`}
                    >
                      <div
                        className={`h-full rounded-full ${source.kind === "direct" ? "bg-ink/30" : "bg-accent"}`}
                        style={{ width: `${share}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : (
            <EmptyState>
              Source details appear when someone follows a link from another site. Direct and
              private visits may not include a source.
            </EmptyState>
          )}
          {sourceRows.length > 0 && (
            <p className="mt-5 border-t border-line pt-4 text-xs leading-5 text-muted">
              {number(sourceTotal + summary.otherReferrerViews + summary.unattributedViews)} tracked
              page views represented here.
            </p>
          )}
        </article>
      </section>

      <section className="mt-4 overflow-hidden rounded-xl border border-line bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-5 sm:px-6">
          <div>
            <h2 className="text-sm font-semibold tracking-tight">Most clicked links</h2>
            <p className="mt-1 text-xs leading-5 text-muted">See what visitors choose to open</p>
          </div>
          <span className="text-xs text-muted">Last 30 days</span>
        </div>
        {summary.topLinks.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] table-fixed text-left text-sm">
              <thead className="bg-surface-raised/60 text-xs text-muted">
                <tr>
                  <th scope="col" className="w-1/2 px-5 py-3 font-medium sm:px-6">
                    Link
                  </th>
                  <th scope="col" className="px-5 py-3 text-right font-medium sm:px-6">
                    Clicks
                  </th>
                  <th scope="col" className="w-1/3 px-5 py-3 font-medium sm:px-6">
                    Share of clicks
                  </th>
                </tr>
              </thead>
              <tbody>
                {summary.topLinks.map((link) => {
                  const share = summary.clicks30d
                    ? Math.round((link.clicks / summary.clicks30d) * 100)
                    : 0;
                  return (
                    <tr key={link.blockId} className="border-t border-line">
                      <th scope="row" className="px-5 py-4 font-medium sm:px-6">
                        <span className="block truncate" title={link.title}>
                          {link.title}
                        </span>
                      </th>
                      <td className="px-5 py-4 text-right tabular-nums sm:px-6">
                        {number(link.clicks)}
                      </td>
                      <td className="px-5 py-4 sm:px-6">
                        <div className="flex items-center gap-3">
                          <div className="h-1.5 min-w-12 flex-1 overflow-hidden rounded-full bg-surface-raised">
                            <div
                              className="h-full rounded-full bg-accent"
                              style={{ width: `${share}%` }}
                            />
                          </div>
                          <span className="w-9 text-right text-xs tabular-nums text-muted">
                            {share}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-5 py-5 sm:px-6">
            <EmptyState>
              Link activity will appear here once visitors start opening links on your page.
            </EmptyState>
          </div>
        )}
      </section>

      <p className="mt-5 flex items-start gap-2 text-xs leading-5 text-muted">
        We collect page views, link clicks, and referring hostnames. Page paths and query strings
        aren’t collected. Social links are counted together by block.
      </p>
    </main>
  );
}

function Metric({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: string;
  detail: string;
  icon: React.ReactNode;
}) {
  return (
    <article className="min-w-0 rounded-xl border border-line bg-surface p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted">{label}</p>
        <span className="text-accent">{icon}</span>
      </div>
      <p className="mt-4 text-3xl font-semibold tracking-[-.045em] tabular-nums">{value}</p>
      <p className="mt-2 text-xs leading-5 text-muted">{detail}</p>
    </article>
  );
}

function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex min-h-40 items-center justify-center px-4 py-8 text-center text-sm leading-6 text-muted">
      {children}
    </p>
  );
}
