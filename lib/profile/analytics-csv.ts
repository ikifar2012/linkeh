import type { AnalyticsSummary } from "@/app/dashboard/analytics/actions";

function cell(value: string | number): string {
  let text = String(value);
  const firstVisible = Array.from(text).find(
    (character) => character.codePointAt(0)! > 32 && !/\s/u.test(character),
  );
  if ((firstVisible && "=+-@".includes(firstVisible)) || /^[\t\r\n]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export function analyticsCsv(summary: AnalyticsSummary): string {
  const rows: Array<Array<string | number>> = [
    ["Section", "Date (UTC)", "Label", "Value"],
    ["Period", "", "Start (UTC)", new Date(summary.periodStart).toISOString()],
    ["Period", "", "End (UTC)", new Date(summary.periodEnd).toISOString()],
    ["Summary", "", "Page views", summary.views30d],
    ["Summary", "", "Profile link clicks", summary.clicks30d],
    ["Summary", "", "Short link redirects", summary.shortLinkRedirects],
    ...(summary.previous
      ? [
          ["Previous equal-length period", "", "Page views", summary.previous.views],
          ["Previous equal-length period", "", "Profile link clicks", summary.previous.clicks],
        ]
      : []),
    ...summary.days.flatMap((day) => [
      ["Daily", day.date, "Page views", day.views],
      ["Daily", day.date, "Profile link clicks", day.clicks],
    ]),
    ...summary.topLinks.map((item) => ["Top profile links", "", item.title, item.clicks]),
    ...summary.referrers.map((item) => ["Sources", "", item.host, item.views]),
    ["Sources", "", "Other sources", summary.otherReferrerViews],
    ["Sources", "", "Direct or private", summary.unattributedViews],
    ...summary.shortLinks.map((item) => [
      "Short link redirects",
      "",
      `${item.title} (/${item.slug})`,
      item.clicks,
    ]),
  ];
  return `\ufeff${rows.map((row) => row.map(cell).join(",")).join("\r\n")}\r\n`;
}
