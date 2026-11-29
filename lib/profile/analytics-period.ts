export const ANALYTICS_RANGES = [7, 30, 90] as const;
export type AnalyticsRange = (typeof ANALYTICS_RANGES)[number];

export function parseAnalyticsRange(value: string | null | undefined): AnalyticsRange {
  const days = Number(value);
  return ANALYTICS_RANGES.find((candidate) => candidate === days) ?? 30;
}

export function analyticsComparison(current: number, previous: number): string {
  if (previous === 0)
    return current === 0 ? "No activity in either period" : "No previous activity";
  const change = ((current - previous) / previous) * 100;
  const rounded = Math.round(change * 10) / 10;
  return `${rounded > 0 ? "+" : ""}${rounded}% vs previous period`;
}

export function analyticsPeriod(days: AnalyticsRange, now = Date.now()) {
  const start = Math.floor(now / 86_400_000) * 86_400_000 - (days - 1) * 86_400_000;
  return { days, start, end: now, previousStart: start - (now - start) };
}

export function customAnalyticsPeriod(from: string, to: string, now = Date.now()) {
  const day = 86_400_000;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) return null;
  const start = Date.parse(`${from}T00:00:00.000Z`);
  const endStart = Date.parse(`${to}T00:00:00.000Z`);
  if (
    !Number.isFinite(start) ||
    !Number.isFinite(endStart) ||
    new Date(start).toISOString().slice(0, 10) !== from ||
    new Date(endStart).toISOString().slice(0, 10) !== to
  )
    return null;
  const today = Math.floor(now / day) * day;
  if (start < today - 89 * day || endStart > today || endStart < start) return null;
  const end = Math.min(endStart + day, now);
  return {
    days: Math.round((endStart - start) / day) + 1,
    start,
    end,
    previousStart: start - (end - start),
  };
}
