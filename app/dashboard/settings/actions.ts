"use server";

import * as service from "@/lib/server/account/settings";

export async function listActiveSessions() {
  return service.listActiveSessions();
}

export async function removePasskey(...args: Parameters<typeof service.removePasskey>) {
  return service.removePasskey(...args);
}

export async function prepareAccountDeletion(
  ...args: Parameters<typeof service.prepareAccountDeletion>
) {
  return service.prepareAccountDeletion(...args);
}

export async function deleteAccount(...args: Parameters<typeof service.deleteAccount>) {
  return service.deleteAccount(...args);
}

export async function analyticsPrivacySetting(
  ...args: Parameters<typeof service.analyticsPrivacySetting>
) {
  return service.analyticsPrivacySetting(...args);
}

export async function setAnalyticsPrivacy(...args: Parameters<typeof service.setAnalyticsPrivacy>) {
  return service.setAnalyticsPrivacy(...args);
}

export async function clearAnalyticsData(...args: Parameters<typeof service.clearAnalyticsData>) {
  return service.clearAnalyticsData(...args);
}
