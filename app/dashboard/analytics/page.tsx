import { headers } from "next/headers";
import { auth } from "@/lib/server/auth";
import { hasPaidAccess } from "@/lib/server/billing";
import { PaidFeaturePreview } from "@/components/paid-feature-preview";
import { DashboardNumber } from "@/components/dashboard-number";
import { redirect } from "next/navigation";
import Eye from "lucide-react/icons/eye";
import MousePointerClick from "lucide-react/icons/mouse-pointer-click";
import Percent from "lucide-react/icons/percent";
import { loadAnalytics } from "./actions";

const number = (value: number) => value.toLocaleString("en-US");
const dateLabel = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en", { ...options, timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );

export default async function AnalyticsPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login?next=/dashboard/analytics");
  if (!(await hasPaidAccess(session.user.id)))
    return (
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <h1 className="text-3xl font-semibold tracking-[-.04em]">Analytics</h1>
        <PaidFeaturePreview feature="analytics" />
      </main>
    );
  const summary = await loadAnalytics();
  if (!summary) redirect("/login?next=/dashboard/analytics");

  const peak = Math.max(1, ...summary.days.flatMap((day) => [day.views, day.clicks]));
  const linePoints = (kind: "views" | "clicks") =>
    summary.days
      .map(
        (day, index) =>
          `${(index / Math.max(1, summary.days.length - 1)) * 1000},${195 - (day[kind] / peak) * 190}`,
      )
      .join(" ");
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
          <p className="text-sm text-muted-foreground">Creator studio</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-[-.04em]">Analytics</h1>
          <p className="mt-2 max-w-xl text-sm leading-5 text-muted-foreground">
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
          value={summary.views30d}
          animateOnMount
          detail="Total visits to your page"
          icon={<Eye size={17} aria-hidden="true" />}
        />
        <Metric
          label="Link clicks"
          value={summary.clicks30d}
          detail="Clicks on links and social blocks"
          icon={<MousePointerClick size={17} aria-hidden="true" />}
        />
        <Metric
          label="Click rate"
          value={clickRate}
          decimals={1}
          suffix="%"
          detail="Clicks ÷ page views"
          icon={<Percent size={17} aria-hidden="true" />}
        />
      </section>

      <section className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(280px,0.9fr)]">
        <article className="min-w-0 overflow-hidden rounded-xl border border-line bg-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold tracking-tight">Traffic over time</h2>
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
                <span className="size-2 rounded-sm bg-ink/25" aria-hidden="true" /> Clicks
              </span>
            </div>
          </div>

          {summary.views30d || summary.clicks30d ? (
            <>
              <div className="relative mt-6 h-52 border-b border-line" aria-hidden="true">
                <svg
                  className="analytics-chart-line h-full w-full"
                  viewBox="0 0 1000 200"
                  preserveAspectRatio="none"
                >
                  <polyline
                    points={linePoints("clicks")}
                    fill="none"
                    stroke="var(--ink)"
                    strokeOpacity="0.35"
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
                className="mt-3 flex justify-between text-xs text-muted-foreground"
                aria-hidden="true"
              >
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
          <p className="mt-5 border-t border-line pt-4 text-xs leading-5 text-muted-foreground">
            Counts are events, not unique people. Tracking may miss visits when blocked. Dates use
            UTC; first and last days may be partial.
          </p>
        </article>

        <article className="min-w-0 overflow-hidden rounded-xl border border-line bg-surface p-5 sm:p-6">
          <div>
            <h2 className="text-sm font-semibold tracking-tight">Where visitors came from</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Referring sites · last 30 days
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

      <section className="mt-4 overflow-hidden rounded-xl border border-line bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-5 sm:px-6">
          <div>
            <h2 className="text-sm font-semibold tracking-tight">Most clicked links</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              See what visitors choose to open
            </p>
          </div>
          <span className="text-xs text-muted-foreground">Last 30 days</span>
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

      <p className="mt-5 flex items-start gap-2 text-xs leading-5 text-muted-foreground">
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
  decimals,
  suffix,
  animateOnMount,
}: {
  label: string;
  value: number;
  decimals?: number;
  suffix?: string;
  animateOnMount?: boolean;
  detail: string;
  icon: React.ReactNode;
}) {
  return (
    <article className="min-w-0 rounded-xl border border-line bg-surface p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{label}</p>
        <span className="text-accent">{icon}</span>
      </div>
      <p className="mt-4 text-3xl font-semibold tracking-[-.045em] tabular-nums">
        <DashboardNumber
          value={value}
          decimals={decimals}
          suffix={suffix}
          animateOnMount={animateOnMount}
        />
      </p>
      <p className="mt-2 text-xs leading-5 text-muted-foreground">{detail}</p>
    </article>
  );
}

function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex min-h-40 items-center justify-center px-4 py-8 text-center text-sm leading-6 text-muted-foreground">
      {children}
    </p>
  );
}
