import { headers } from "next/headers";
import { auth } from "@/lib/server/auth";
import { hasPaidAccess } from "@/lib/server/billing/paid-access";
import { PaidFeaturePreview } from "@/components/paid-feature-preview";
import { DashboardNumber } from "@/components/dashboard-number";
import { redirect } from "next/navigation";
import { TrafficOverview } from "./traffic-overview";
import { loadAnalytics } from "./actions";
import Link from "next/link";
import {
  parseAnalyticsRange,
  customAnalyticsPeriod,
  ANALYTICS_RANGES,
} from "@/lib/profile/analytics-period";
import { AnalyticsReportButton } from "@/components/analytics-report-button";

const number = (value: number) => value.toLocaleString("en-US");
const dateLabel = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en", { ...options, timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; from?: string; to?: string }>;
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login?next=/dashboard/analytics");
  if (!(await hasPaidAccess(session.user.id)))
    return (
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <h1 className="text-3xl font-semibold tracking-[-.04em]">Analytics</h1>
        <PaidFeaturePreview feature="analytics" />
      </main>
    );
  const params = await searchParams;
  const requestedDates =
    typeof params.from === "string" && typeof params.to === "string"
      ? { from: params.from, to: params.to }
      : undefined;
  const custom = requestedDates && customAnalyticsPeriod(requestedDates.from, requestedDates.to);
  const invalidDates = Boolean((params.from || params.to) && !custom);
  const summary = await loadAnalytics(
    parseAnalyticsRange(params.range),
    custom ? requestedDates : undefined,
  );
  if (!summary) redirect("/login?next=/dashboard/analytics");
  const today = new Date().toISOString().slice(0, 10);
  const earliest = new Date(Math.floor(Date.now() / 86_400_000) * 86_400_000 - 89 * 86_400_000)
    .toISOString()
    .slice(0, 10);
  const periodLabel = `${new Date(summary.periodStart).toISOString().slice(0, 10)} to ${new Date(Math.max(summary.periodStart, summary.periodEnd - 1)).toISOString().slice(0, 10)} UTC`;
  const partial = summary.periodEnd % 86_400_000 !== 0;

  const peak = Math.max(1, ...summary.days.flatMap((day) => [day.views, day.clicks]));
  const linePoints = (kind: "views" | "clicks") =>
    summary.days
      .map(
        (day, index) =>
          `${(index / Math.max(1, summary.days.length - 1)) * 1000},${195 - (day[kind] / peak) * 190}`,
      )
      .join(" ");
  const busiest = summary.days.reduce<(typeof summary.days)[number] | null>(
    (best, day) => (!best || day.views > best.views ? day : best),
    null,
  );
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
          <p className="text-sm text-muted-foreground">Creator studio</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-[-.04em]">Analytics</h1>
          <p className="mt-2 max-w-xl text-sm leading-5 text-muted-foreground">{periodLabel}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <nav
            aria-label="Analytics date range"
            className="studio-filters flex max-w-full flex-wrap gap-1 rounded-xl border border-line bg-surface-raised p-1"
          >
            {ANALYTICS_RANGES.map((range) => (
              <Link
                key={range}
                href={`/dashboard/analytics?range=${range}`}
                aria-current={!custom && summary.range === range ? "page" : undefined}
                className="studio-tab inline-flex min-h-11 items-center justify-center rounded-lg px-2 sm:px-3 text-sm font-medium"
              >
                {range} days
              </Link>
            ))}
          </nav>
          <AnalyticsReportButton summary={summary} />
        </div>
      </header>
      <details className="mt-3" key={periodLabel} open={Boolean(custom || invalidDates)}>
        <summary className="w-fit cursor-pointer py-3 text-sm font-medium text-muted-foreground hover:text-ink">
          Custom date range
        </summary>
        <form
          method="get"
          className="mt-4 flex flex-wrap items-end gap-3"
          aria-label="Custom analytics date range"
        >
          <label className="grid gap-1 text-xs text-muted-foreground">
            From (UTC)
            <input
              type="date"
              name="from"
              min={earliest}
              max={today}
              defaultValue={
                custom
                  ? requestedDates?.from
                  : new Date(summary.periodStart).toISOString().slice(0, 10)
              }
              required
              className="editor-input"
            />
          </label>
          <label className="grid gap-1 text-xs text-muted-foreground">
            To (UTC)
            <input
              type="date"
              name="to"
              min={earliest}
              max={today}
              defaultValue={
                custom
                  ? requestedDates?.to
                  : new Date(Math.max(summary.periodStart, summary.periodEnd - 1))
                      .toISOString()
                      .slice(0, 10)
              }
              required
              className="editor-input"
            />
          </label>
          <button
            type="submit"
            className="min-h-11 rounded-lg border border-line bg-surface px-4 text-sm font-medium hover:bg-surface-raised"
          >
            Apply dates
          </button>
          <p className="text-xs text-muted-foreground">Up to the last 90 days.</p>
        </form>
      </details>
      {invalidDates && (
        <p role="alert" className="mt-2 text-sm text-danger">
          Choose valid dates within the last 90 days, with the start on or before the end.
        </p>
      )}
      {!summary.enabled && (
        <p className="mt-5 rounded-lg border border-line bg-surface p-4 text-sm text-muted-foreground">
          Analytics is off or no page is selected. Previously collected data may still appear.{" "}
          <Link
            href="/dashboard/settings#privacy"
            className="text-ink underline underline-offset-4"
          >
            Manage analytics
          </Link>
        </p>
      )}

      <section
        aria-label="Performance summary"
        className="mt-6 grid gap-5 lg:grid-cols-[minmax(300px,1fr)_minmax(0,2fr)]"
      >
        <TrafficOverview traffic={summary} />
        <article className="min-w-0 overflow-hidden rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold tracking-tight">Traffic over time</h2>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Daily views and link clicks
              </p>
            </div>
            <div
              className="flex min-h-5 items-center gap-4 text-xs text-muted-foreground"
              aria-label="Chart legend"
            >
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-sm bg-accent" aria-hidden="true" /> Views
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-sm bg-ink/45" aria-hidden="true" /> Clicks
              </span>
            </div>
          </div>

          {summary.views30d || summary.clicks30d ? (
            <>
              <div className="relative mt-6 ml-10 h-52 border-b border-line" aria-hidden="true">
                <span className="absolute right-full top-0 mr-2 text-xs tabular-nums text-muted-foreground">
                  {number(peak)}
                </span>
                <span className="absolute right-full bottom-0 mr-2 text-xs tabular-nums text-muted-foreground">
                  0
                </span>
                <svg
                  className="analytics-chart-line h-full w-full"
                  viewBox="0 0 1000 200"
                  preserveAspectRatio="none"
                >
                  <polyline
                    points={linePoints("clicks")}
                    fill="none"
                    stroke="var(--ink)"
                    strokeOpacity="0.45"
                    strokeWidth="2"
                    vectorEffect="non-scaling-stroke"
                  />
                  <polyline
                    points={linePoints("views")}
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="2"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
                {summary.days.length === 1 && (
                  <div className="absolute inset-0 flex items-end justify-center gap-8">
                    {(["views", "clicks"] as const).map((kind) => (
                      <span
                        key={kind}
                        className={`relative w-10 rounded-t-md ${kind === "views" ? "bg-accent" : "bg-ink/45"}`}
                        style={{ height: `${(summary.days[0][kind] / peak) * 100}%` }}
                      >
                        <span className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2 text-xs tabular-nums">
                          {number(summary.days[0][kind])}
                        </span>
                      </span>
                    ))}
                  </div>
                )}
                <div className="absolute inset-0 flex">
                  {summary.days.map((day) => (
                    <div
                      key={day.date}
                      className="h-full min-w-0 flex-1"
                      title={`${day.date}: ${number(day.views)} views, ${number(day.clicks)} clicks`}
                    />
                  ))}
                </div>
              </div>
              <div
                className="mt-3 ml-10 flex justify-between text-xs text-muted-foreground [&>span:only-child]:mx-auto"
                aria-hidden="true"
              >
                <span>
                  {summary.days[0] &&
                    dateLabel(summary.days[0].date, { month: "short", day: "numeric" })}
                </span>
                {summary.days.length > 2 && (
                  <span>
                    {summary.days[Math.floor(summary.days.length / 2)] &&
                      dateLabel(summary.days[Math.floor(summary.days.length / 2)].date, {
                        month: "short",
                        day: "numeric",
                      })}
                  </span>
                )}
                {summary.days.length > 1 && (
                  <span>
                    {summary.days.at(-1) &&
                      dateLabel(summary.days.at(-1)!.date, { month: "short", day: "numeric" })}
                  </span>
                )}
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
          <p className="mt-5 border-t border-line pt-4 text-xs leading-5 text-muted-foreground">
            Counts are events, not unique people. Tracking may miss visits when blocked. Dates use
            UTC; {partial ? "today is partial. " : ""}Previous periods cover the same number of
            hours and may include time before tracking was enabled. Recording is limited to 300
            profile events per minute.
          </p>
        </article>
      </section>
      <section className="mt-5 grid gap-5 lg:grid-cols-[minmax(300px,1fr)_minmax(0,2fr)]">
        <article className="min-w-0 rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <h2 className="font-semibold tracking-tight">Daily page views</h2>
          {busiest?.views ? (
            <>
              <p className="mt-1 text-xs text-muted-foreground">
                Peak · {number(busiest.views)} on{" "}
                {dateLabel(busiest.date, { month: "short", day: "numeric" })}
              </p>
              <div className="mt-6 grid grid-cols-7 gap-1.5 text-center text-xs text-muted-foreground">
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((label) => (
                  <span key={label}>{label}</span>
                ))}
                {summary.days.map(({ date, views }, index) => (
                  <div
                    key={date}
                    title={`${date}: ${number(views)} views`}
                    className="relative grid h-7 place-items-center rounded bg-surface-raised text-ink"
                    style={{
                      gridColumnStart:
                        index === 0 ? ((new Date(date).getUTCDay() + 6) % 7) + 1 : undefined,
                    }}
                  >
                    <span
                      className="absolute inset-0 rounded bg-accent"
                      style={{ opacity: views ? 0.1 + (0.32 * views) / busiest.views : 0 }}
                    />
                    <span className="relative">{Number(date.slice(-2))}</span>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex items-center justify-end gap-1 text-xs text-muted-foreground">
                Less{" "}
                {[0, 0.1, 0.2, 0.3, 0.42].map((opacity) => (
                  <span key={opacity} className="size-3 rounded-sm bg-surface-raised">
                    <span className="block size-full rounded-sm bg-accent" style={{ opacity }} />
                  </span>
                ))}{" "}
                More
              </div>
            </>
          ) : (
            <EmptyState>No page views in this period.</EmptyState>
          )}
        </article>
        <article className="min-w-0 overflow-hidden rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <div>
            <h2 className="text-base font-semibold tracking-tight">Where visitors came from</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Up to 100 referring sites · {periodLabel}
            </p>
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
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        <DashboardNumber value={source.views} />{" "}
                        <span className="text-xs">
                          · <DashboardNumber value={share} suffix="%" />
                        </span>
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
            <p className="mt-5 border-t border-line pt-4 text-xs leading-5 text-muted-foreground">
              <DashboardNumber
                value={sourceTotal + summary.otherReferrerViews + summary.unattributedViews}
              />{" "}
              tracked page views represented here.
            </p>
          )}
        </article>
      </section>

      <section className="mt-5 overflow-hidden rounded-2xl border border-line bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-5 sm:px-6">
          <div>
            <h2 className="text-base font-semibold tracking-tight">Most clicked links</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              See what visitors choose to open (up to 100 links)
            </p>
          </div>
          <span className="text-xs text-muted-foreground">{periodLabel}</span>
        </div>
        {summary.topLinks.length ? (
          <div className="overflow-hidden">
            <table className="w-full table-fixed text-left text-sm">
              <thead className="bg-surface-raised/60 text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="w-[45%] px-3 py-3 font-medium sm:w-1/2 sm:px-6">
                    Link
                  </th>
                  <th scope="col" className="px-2 py-3 text-right font-medium sm:px-6">
                    Clicks
                  </th>
                  <th
                    scope="col"
                    className="w-[32%] px-3 py-3 text-right font-medium sm:w-1/3 sm:px-6 sm:text-left"
                  >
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
                      <th scope="row" className="px-3 py-4 font-medium sm:px-6">
                        <span
                          className="block [overflow-wrap:anywhere] sm:truncate"
                          title={link.title}
                        >
                          {link.title}
                        </span>
                      </th>
                      <td className="break-all px-2 py-4 text-right tabular-nums sm:px-6">
                        <DashboardNumber value={link.clicks} />
                      </td>
                      <td className="px-3 py-4 sm:px-6">
                        <div className="flex items-center gap-3">
                          <div className="hidden h-1.5 min-w-12 flex-1 overflow-hidden rounded-full bg-surface-raised sm:block">
                            <div
                              className="h-full rounded-full bg-accent"
                              style={{ width: `${share}%` }}
                            />
                          </div>
                          <span className="ml-auto w-9 text-right text-xs tabular-nums text-muted-foreground">
                            <DashboardNumber value={share} suffix="%" />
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

      <section className="mt-5 overflow-hidden rounded-2xl border border-line bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-5 sm:px-6">
          <div>
            <h2 className="text-base font-semibold tracking-tight">Short link redirects</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Up to 100 links, separate from clicks on your profile
            </p>
          </div>
          <Link
            href="/dashboard/shortlinks"
            className="text-xs text-ink underline underline-offset-4"
          >
            Manage short links
          </Link>
        </div>
        {summary.shortLinks.length ? (
          <ul className="divide-y divide-line">
            {summary.shortLinks.map((link) => (
              <li
                key={link.id}
                className="flex items-center justify-between gap-3 px-5 py-4 text-sm sm:px-6"
              >
                <span className="min-w-0">
                  <span className="block break-words font-medium">{link.title}</span>
                  <span className="block break-all text-xs text-muted-foreground">
                    /{link.slug}
                  </span>
                </span>
                <span className="shrink-0 tabular-nums">
                  <DashboardNumber value={link.clicks} /> redirects
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="px-5 py-5 sm:px-6">
            <EmptyState>Short link activity will appear here after a link is opened.</EmptyState>
          </div>
        )}
        <p className="border-t border-line px-5 py-4 text-xs leading-5 text-muted-foreground sm:px-6">
          Redirect counts include repeat visits and some link previews.{" "}
          {partial && "Today’s totals are partial."}
        </p>
      </section>

      <p className="mt-5 flex items-start gap-2 text-xs leading-5 text-muted-foreground">
        We collect page views, link clicks, and referring hostnames. Page paths and query strings
        aren’t collected. New social clicks are broken down by link; older clicks may be grouped by
        block.
      </p>
    </main>
  );
}

function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex min-h-40 items-center justify-center px-4 py-8 text-center text-sm leading-6 text-muted-foreground">
      {children}
    </p>
  );
}
