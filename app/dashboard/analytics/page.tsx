import { redirect } from "next/navigation";
import Link from "next/link";
import { loadAnalytics } from "./actions";

export default async function AnalyticsPage() {
  const summary = await loadAnalytics();
  if (!summary) redirect("/login?next=/dashboard/analytics");
  const peak = Math.max(1, ...summary.days.map((day) => day.views));
  const dateLabel = (date: string) =>
    new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" }).format(
      new Date(`${date}T00:00:00Z`),
    );
  return (
    <main className="mx-auto max-w-5xl p-6 sm:p-10">
      <p className="text-sm text-muted">CREATOR STUDIO / ANALYTICS</p>
      <h1 className="mt-2 text-3xl font-medium tracking-[-.06em]">A little insight.</h1>
      {!summary.enabled && (
        <section className="mt-6 rounded-3xl border border-line bg-surface p-6">
          <h2 className="font-medium">Analytics are part of Linkeh Pro</h2>
          <p className="mt-2 text-sm text-muted">
            See how people find your page and which links they open when Pro is available.
          </p>
          <Link
            href="/dashboard/billing"
            className="mt-4 inline-block text-sm font-medium text-ink underline decoration-white/30 underline-offset-4"
          >
            View your plan
          </Link>
        </section>
      )}
      {summary.enabled && (
        <>
          <div className="mt-7 grid gap-4 sm:grid-cols-2">
            <article className="rounded-3xl border border-line bg-surface p-6">
              <p className="text-sm text-muted">Page views · 30 days</p>
              <p className="mt-3 text-3xl font-medium">
                {summary.views30d.toLocaleString("en-US")}
              </p>
            </article>
            <article className="rounded-3xl border border-line bg-surface p-6">
              <p className="text-sm text-muted">Link clicks · 30 days</p>
              <p className="mt-3 text-3xl font-medium">
                {summary.clicks30d.toLocaleString("en-US")}
              </p>
            </article>
          </div>
          <p className="mt-3 text-xs leading-5 text-muted">
            The last 30 days, in UTC. The first and last chart days may be partial. Counts are
            events, not unique people; some visits may be missed when tracking is blocked. Social
            links are counted together by block.
          </p>
          <section className="mt-5 rounded-3xl border border-line bg-surface p-6">
            <h2 className="font-medium">Views by day</h2>
            {summary.views30d > 0 ? (
              <>
                <div className="mt-5 flex h-40 items-end gap-1" aria-hidden="true">
                  {summary.days.map((day) => (
                    <div
                      key={day.date}
                      className="flex h-full min-w-0 flex-1 flex-col justify-end"
                      title={`${day.date}: ${day.views} views, ${day.clicks} clicks`}
                    >
                      <div
                        className="w-full rounded-t bg-accent"
                        style={{
                          height: `${day.views ? Math.max(3, (day.views / peak) * 100) : 0}%`,
                        }}
                      />
                    </div>
                  ))}
                </div>
                <div className="mt-2 flex justify-between text-xs text-muted" aria-hidden="true">
                  <span>{dateLabel(summary.days[0].date)}</span>
                  <span>{dateLabel(summary.days[summary.days.length - 1].date)}</span>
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
              <p className="mt-3 text-sm text-muted">
                Views will appear after someone visits your published page.
              </p>
            )}
          </section>
          <section className="mt-5 rounded-3xl border border-line bg-surface p-6">
            <h2 className="font-medium">Most clicked links</h2>
            {summary.topLinks.length ? (
              <ol className="mt-4 space-y-3">
                {summary.topLinks.map((link, index) => (
                  <li key={link.blockId} className="flex justify-between gap-4 text-sm">
                    <span className="min-w-0 break-words">
                      {index + 1}. {link.title}
                    </span>
                    <span className="shrink-0 text-muted">{link.clicks} clicks</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-3 text-sm text-muted">
                Link clicks will appear after people use your published page.
              </p>
            )}
          </section>
          {summary.enabled && (
            <section className="mt-5 rounded-3xl border border-line bg-surface p-6">
              <h2 className="font-medium">Where visitors came from</h2>
              <p className="mt-2 text-sm text-muted">
                Top 10 source hostnames in the last 30 days. Page paths and query strings are not
                collected.
              </p>
              {summary.referrers.length || summary.unattributedViews ? (
                <ol className="mt-5 space-y-3">
                  {summary.referrers.map((source) => (
                    <li key={source.host} className="flex justify-between gap-4 text-sm">
                      <span className="break-all">{source.host}</span>
                      <span className="shrink-0 text-muted">{source.views} views</span>
                    </li>
                  ))}
                  {summary.otherReferrerViews > 0 && (
                    <li className="flex justify-between gap-4 text-sm">
                      <span>Other sources</span>
                      <span className="shrink-0 text-muted">
                        {summary.otherReferrerViews} views
                      </span>
                    </li>
                  )}
                  {summary.unattributedViews > 0 && (
                    <li className="flex justify-between gap-4 border-t border-line pt-3 text-sm">
                      <span>Direct, private, or unavailable</span>
                      <span className="shrink-0 text-muted">{summary.unattributedViews} views</span>
                    </li>
                  )}
                </ol>
              ) : (
                <p className="mt-4 text-sm text-muted">
                  Referral sources will appear after visitors open your page from another site.
                </p>
              )}
            </section>
          )}
        </>
      )}
    </main>
  );
}
