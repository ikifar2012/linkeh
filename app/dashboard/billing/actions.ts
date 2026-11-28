"use server";

import * as service from "@/lib/server/billing/checkout";

export async function checkout(...args: Parameters<typeof service.checkout>) {
  return service.checkout(...args);
}
export async function portal(...args: Parameters<typeof service.portal>) {
  return service.portal(...args);
}
export async function cancelCheckout(...args: Parameters<typeof service.cancelCheckout>) {
  return service.cancelCheckout(...args);
}
