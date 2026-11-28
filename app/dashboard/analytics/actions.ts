"use server";

import * as service from "@/lib/server/db/analytics";
export type { AnalyticsSummary } from "@/lib/server/db/analytics";

export async function loadAnalyticsOverview(
  ...args: Parameters<typeof service.loadAnalyticsOverview>
) {
  return service.loadAnalyticsOverview(...args);
}

export async function loadAnalytics(...args: Parameters<typeof service.loadAnalytics>) {
  return service.loadAnalytics(...args);
}
