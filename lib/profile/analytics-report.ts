import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import type { AnalyticsSummary } from "@/app/dashboard/analytics/actions";

export async function createAnalyticsReport(
  summary: AnalyticsSummary,
  regularBytes: Uint8Array,
  boldBytes: Uint8Array,
  fallbackBytes: Uint8Array[] = [],
): Promise<{ bytes: Uint8Array; missingGlyphs: boolean; missingCharacters: number[] }> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const regular = await pdf.embedFont(regularBytes, { subset: false });
  const bold = await pdf.embedFont(boldBytes, { subset: false });
  const fallbacks = await Promise.all(
    fallbackBytes.map((bytes) => pdf.embedFont(bytes, { subset: false })),
  );
  const dark = rgb(0.08, 0.1, 0.15);
  const missingCharacters = new Set<number>();
  const characterSets = new Map<PDFFont, Set<number>>();
  const supports = (font: PDFFont, codepoint: number) => {
    let set = characterSets.get(font);
    if (!set) {
      set = new Set(font.getCharacterSet());
      characterSets.set(font, set);
    }
    return set.has(codepoint);
  };
  const draw = (
    page: PDFPage,
    raw: string,
    x: number,
    y: number,
    size: number,
    font = regular,
    color = dark,
    maxWidth = 500,
  ) => {
    const runs: Array<{ font: PDFFont; text: string }> = [];
    let width = 0;
    let truncated = false;
    for (const original of raw.replace(/[\r\n\t]+/g, " ")) {
      const codepoint = original.codePointAt(0)!;
      const selected = [font, ...fallbacks].find((candidate) => supports(candidate, codepoint));
      if (!selected) missingCharacters.add(codepoint);
      const chosen = selected ?? font;
      const character = selected ? original : "?";
      const characterWidth = chosen.widthOfTextAtSize(character, size);
      if (width + characterWidth > maxWidth) {
        truncated = true;
        break;
      }
      const last = runs.at(-1);
      if (last?.font === chosen) last.text += character;
      else runs.push({ font: chosen, text: character });
      width += characterWidth;
    }
    if (truncated) {
      const ellipsisWidth = font.widthOfTextAtSize("…", size);
      while (runs.length && width + ellipsisWidth > maxWidth) {
        const last = runs[runs.length - 1];
        const characters = Array.from(last.text);
        const removed = characters.pop()!;
        width -= last.font.widthOfTextAtSize(removed, size);
        last.text = characters.join("");
        if (!last.text) runs.pop();
      }
      runs.push({ font, text: "…" });
    }
    let position = x;
    for (const run of runs) {
      page.drawText(run.text, { x: position, y, size, font: run.font, color });
      position += run.font.widthOfTextAtSize(run.text, size);
    }
  };
  const date = (timestamp: number) =>
    new Intl.DateTimeFormat("en", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "UTC",
    }).format(new Date(timestamp));
  const num = (n: number) => n.toLocaleString("en-US");
  const background = rgb(0, 0, 0);
  const paper = rgb(0.98, 0.98, 0.98);
  const ink = rgb(0.93, 0.93, 0.93);
  const secondary = rgb(0.65, 0.65, 0.65);
  const rule = rgb(0.19, 0.19, 0.19);
  const accent = rgb(0.94, 0.94, 0.94);
  const lightText = rgb(0.65, 0.65, 0.65);
  const pageCount = summary.shortLinks.length ? 3 : 2;
  const period = `${date(summary.periodStart)} – ${date(summary.periodEnd)} UTC`;
  const creator = summary.creatorName
    ? `${summary.creatorName}  ·  @${summary.username ?? "creator"}`
    : summary.username
      ? `@${summary.username}`
      : "Creator page";
  const periodDays = `${new Date(summary.periodStart).toISOString().slice(0, 10)} to ${new Date(Math.max(summary.periodStart, summary.periodEnd - 1)).toISOString().slice(0, 10)} UTC`;
  const header = (page: PDFPage, title: string, subtitle: string) => {
    page.drawRectangle({ x: 0, y: 0, width: 595, height: 842, color: background });
    page.drawLine({
      start: { x: 44, y: 710 },
      end: { x: 551, y: 710 },
      thickness: 0.7,
      color: rule,
    });
    page.drawRectangle({ x: 44, y: 794, width: 6, height: 6, color: accent });
    draw(page, "linkeh.", 58, 791, 12, bold, paper, 100);
    draw(page, "CREATOR ANALYTICS", 418, 794, 8, bold, lightText, 132);
    draw(page, title, 44, 751, 25, bold, paper, 505);
    draw(page, subtitle, 44, 728, 10, regular, lightText, 505);
  };
  const footer = (page: PDFPage, number: number) => {
    page.drawLine({ start: { x: 44, y: 49 }, end: { x: 551, y: 49 }, thickness: 0.7, color: rule });
    draw(page, "linkeh.  /  Creator analytics", 44, 31, 8, regular, secondary);
    draw(page, `${number} / ${pageCount}`, 520, 31, 8, bold, secondary, 31);
  };
  const page = pdf.addPage([595, 842]);
  header(page, "Performance report", creator);
  draw(page, "Reporting period", 44, 681, 9, bold, secondary);
  draw(page, period, 44, 664, 10, regular, ink);
  draw(page, "Performance at a glance", 44, 626, 14, bold, ink);
  const metrics = [
    { label: "Page views", value: num(summary.views30d), previous: summary.previous?.views },
    {
      label: "Profile link clicks",
      value: num(summary.clicks30d),
      previous: summary.previous?.clicks,
    },
    { label: "Short link redirects", value: num(summary.shortLinkRedirects) },
    {
      label: "Clicks per 100 views",
      value: summary.views30d ? ((summary.clicks30d / summary.views30d) * 100).toFixed(1) : "—",
    },
  ];
  metrics.forEach((metric, index) => {
    const x = 44 + (index % 2) * 258;
    const top = 611 - Math.floor(index / 2) * 69;
    page.drawRectangle({
      x,
      y: top - 59,
      width: 249,
      height: 59,
      color: background,
      borderColor: rule,
      borderWidth: 0.7,
    });
    draw(page, metric.label, x + 13, top - 17, 9, regular, secondary, 225);
    draw(page, metric.value, x + 13, top - 43, 20, bold, ink, 120);
    if (metric.previous !== undefined)
      draw(
        page,
        `Previous: ${num(metric.previous)}`,
        x + 132,
        top - 41,
        8,
        regular,
        secondary,
        103,
      );
  });
  draw(page, "Activity over time", 44, 448, 14, bold, ink);
  draw(page, "Daily page views and profile link clicks", 44, 432, 9, regular, secondary);
  const chart = { x: 75, y: 288, w: 476, h: 117 };
  const peak = Math.max(1, ...summary.days.flatMap((day) => [day.views, day.clicks]));
  for (const fraction of [0, 0.5, 1]) {
    const y = chart.y + chart.h * fraction;
    page.drawLine({
      start: { x: chart.x, y },
      end: { x: chart.x + chart.w, y },
      thickness: 0.6,
      color: rule,
    });
    draw(page, num(Math.round(peak * fraction)), 44, y - 3, 8, regular, secondary, 27);
  }
  if (summary.days.length === 1) {
    page.drawCircle({
      x: chart.x + chart.w / 2,
      y: chart.y + (summary.days[0].views / peak) * chart.h,
      size: 3,
      color: accent,
    });
    page.drawCircle({
      x: chart.x + chart.w / 2,
      y: chart.y + (summary.days[0].clicks / peak) * chart.h,
      size: 2,
      color: secondary,
    });
  }
  for (const kind of ["views", "clicks"] as const) {
    for (let i = 1; i < summary.days.length; i++) {
      const x = (index: number) =>
        chart.x + (index / Math.max(1, summary.days.length - 1)) * chart.w;
      const y = (index: number) => chart.y + (summary.days[index][kind] / peak) * chart.h;
      page.drawLine({
        start: { x: x(i - 1), y: y(i - 1) },
        end: { x: x(i), y: y(i) },
        thickness: kind === "views" ? 2 : 1.2,
        color: kind === "views" ? accent : secondary,
      });
    }
  }
  if (summary.days.length) {
    draw(page, summary.days[0].date, chart.x, 273, 8, regular, secondary);
    if (summary.days.length > 1)
      draw(page, summary.days.at(-1)!.date, chart.x + chart.w - 55, 273, 8, regular, secondary);
  }
  page.drawRectangle({ x: 44, y: 249, width: 8, height: 3, color: accent });
  draw(page, "Page views", 58, 246, 8, regular, secondary);
  page.drawRectangle({ x: 136, y: 249, width: 8, height: 3, color: secondary });
  draw(page, "Profile link clicks", 150, 246, 8, regular, secondary);
  page.drawLine({ start: { x: 44, y: 225 }, end: { x: 551, y: 225 }, thickness: 0.7, color: rule });
  draw(page, "Reading this report", 44, 207, 9, bold, ink);
  draw(
    page,
    "Counts are events, not unique people; clicks can exceed views.",
    44,
    190,
    8,
    regular,
    secondary,
  );
  draw(
    page,
    "Tracking may be blocked; up to 300 profile events are recorded per minute.",
    44,
    176,
    8,
    regular,
    secondary,
  );
  draw(
    page,
    `${summary.periodEnd % 86_400_000 ? "Today is partial. " : ""}Earlier social clicks may be grouped by block.`,
    44,
    162,
    8,
    regular,
    secondary,
  );
  if (summary.previous)
    draw(
      page,
      "Previous period covers equal hours; tracking may not have been active throughout.",
      44,
      148,
      8,
      regular,
      secondary,
    );
  footer(page, 1);

  const detail = pdf.addPage([595, 842]);
  header(detail, "Links & traffic", `${creator}  ·  ${periodDays}`);
  const left = 44,
    right = 309,
    columnWidth = 242;
  draw(detail, "Most clicked links", left, 675, 14, bold, ink);
  draw(detail, "Up to 10 profile links", left, 657, 9, regular, secondary);
  draw(detail, "Where views came from", right, 675, 14, bold, ink);
  draw(detail, "Up to 10 referring sites", right, 657, 9, regular, secondary);
  const drawRow = (
    target: PDFPage,
    x: number,
    y: number,
    label: string,
    value: number,
    total: number,
  ) => {
    target.drawLine({
      start: { x, y: y + 13 },
      end: { x: x + columnWidth, y: y + 13 },
      thickness: 0.6,
      color: rule,
    });
    const formatted = num(value);
    const countSize = Math.min(9, (72 * 9) / bold.widthOfTextAtSize(formatted, 9));
    const countWidth = bold.widthOfTextAtSize(formatted, countSize);
    draw(target, label, x, y - 1, 9, regular, ink, columnWidth - countWidth - 12);
    draw(target, formatted, x + columnWidth - countWidth, y - 1, countSize, bold, ink, 72);
    const share = total ? Math.min(1, value / total) : 0;
    target.drawRectangle({ x, y: y - 11, width: columnWidth, height: 2, color: rule });
    if (share > 0)
      target.drawRectangle({ x, y: y - 11, width: columnWidth * share, height: 2, color: accent });
  };
  if (!summary.topLinks.length)
    draw(detail, "No link clicks in this period.", left, 621, 9, regular, secondary, columnWidth);
  summary.topLinks
    .slice(0, 10)
    .forEach((item, index) =>
      drawRow(detail, left, 622 - index * 39, item.title, item.clicks, summary.clicks30d),
    );
  const otherSources =
    summary.otherReferrerViews +
    summary.referrers.slice(10).reduce((sum, source) => sum + source.views, 0);
  const sources = [
    ...summary.referrers
      .slice(0, 10)
      .map((source) => ({ label: source.host, views: source.views })),
    ...(otherSources ? [{ label: "Other sources", views: otherSources }] : []),
    ...(summary.unattributedViews
      ? [{ label: "Direct or private", views: summary.unattributedViews }]
      : []),
  ];
  if (!sources.length)
    draw(detail, "No page views in this period.", right, 621, 9, regular, secondary, columnWidth);
  sources.forEach((source, index) =>
    drawRow(detail, right, 622 - index * 39, source.label, source.views, summary.views30d),
  );
  draw(
    detail,
    "Sources show referring hostnames when available, not individual campaigns.",
    44,
    94,
    8,
    regular,
    secondary,
  );
  footer(detail, 2);

  if (summary.shortLinks.length) {
    const shortPage = pdf.addPage([595, 842]);
    header(shortPage, "Short link redirects", `${creator}  ·  ${periodDays}`);
    draw(shortPage, "Your top short links", 44, 675, 14, bold, ink);
    draw(
      shortPage,
      "Redirects are separate from profile link clicks.",
      44,
      657,
      9,
      regular,
      secondary,
    );
    const top = Math.max(1, ...summary.shortLinks.slice(0, 10).map((item) => item.clicks));
    summary.shortLinks.slice(0, 10).forEach((item, index) => {
      const y = 628 - index * 49;
      shortPage.drawLine({
        start: { x: 44, y: y + 12 },
        end: { x: 551, y: y + 12 },
        thickness: 0.6,
        color: rule,
      });
      draw(shortPage, item.title, 44, y - 1, 10, bold, ink, 360);
      draw(shortPage, `/${item.slug}`, 44, y - 16, 8, regular, secondary, 360);
      const formatted = num(item.clicks);
      draw(
        shortPage,
        formatted,
        551 - Math.min(75, bold.widthOfTextAtSize(formatted, 10)),
        y - 1,
        10,
        bold,
        ink,
        75,
      );
      shortPage.drawRectangle({ x: 44, y: y - 26, width: 507, height: 2, color: rule });
      if (item.clicks)
        shortPage.drawRectangle({
          x: 44,
          y: y - 26,
          width: (507 * item.clicks) / top,
          height: 2,
          color: accent,
        });
    });
    draw(
      shortPage,
      `Includes repeat visits and some link previews.${summary.periodEnd % 86_400_000 ? " Today is partial." : ""}`,
      44,
      94,
      8,
      regular,
      secondary,
    );
    footer(shortPage, 3);
  }
  pdf.setTitle("Linkeh creator performance report");
  const missingGlyphs = missingCharacters.size > 0;
  if (missingGlyphs)
    draw(
      page,
      "Some characters could not be displayed and were replaced with ?.",
      44,
      129,
      8,
      regular,
      secondary,
    );
  return { bytes: await pdf.save(), missingGlyphs, missingCharacters: [...missingCharacters] };
}
