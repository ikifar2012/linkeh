"use server";

import * as service from "@/lib/server/analytics/dashboard";
export type { AnalyticsSummary } from "@/lib/server/analytics/dashboard";

export async function loadAnalyticsOverview(
  ...args: Parameters<typeof service.loadAnalyticsOverview>
) {
  return service.loadAnalyticsOverview(...args);
}

export async function loadAnalytics(...args: Parameters<typeof service.loadAnalytics>) {
  return service.loadAnalytics(...args);
}
