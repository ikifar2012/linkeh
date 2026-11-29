"use server";

import * as service from "@/lib/server/profile/editor";

export async function loadProfile(...args: Parameters<typeof service.loadProfile>) {
  return service.loadProfile(...args);
}

export async function restorePublishedDraft(
  ...args: Parameters<typeof service.restorePublishedDraft>
) {
  return service.restorePublishedDraft(...args);
}

export async function validateImportedProfile(
  ...args: Parameters<typeof service.validateImportedProfile>
) {
  return service.validateImportedProfile(...args);
}

export async function saveProfile(...args: Parameters<typeof service.saveProfile>) {
  return service.saveProfile(...args);
}

export async function publishProfile(...args: Parameters<typeof service.publishProfile>) {
  return service.publishProfile(...args);
}
