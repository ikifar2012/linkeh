"use server";

import * as service from "@/lib/server/admin/subscribers";

export async function grantTrial(...args: Parameters<typeof service.grantTrial>) {
  return service.grantTrial(...args);
}

export async function revokeTrial(...args: Parameters<typeof service.revokeTrial>) {
  return service.revokeTrial(...args);
}

export async function refreshSubscriber(...args: Parameters<typeof service.refreshSubscriber>) {
  return service.refreshSubscriber(...args);
}
