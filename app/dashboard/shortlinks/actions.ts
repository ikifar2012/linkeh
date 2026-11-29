"use server";

import * as service from "@/lib/server/shortlinks/manage";

export async function createShortLink(...args: Parameters<typeof service.createShortLink>) {
  return service.createShortLink(...args);
}

export async function updateShortLink(...args: Parameters<typeof service.updateShortLink>) {
  return service.updateShortLink(...args);
}

export async function setShortLinkActive(...args: Parameters<typeof service.setShortLinkActive>) {
  return service.setShortLinkActive(...args);
}

export async function loadShortLinks(...args: Parameters<typeof service.loadShortLinks>) {
  return service.loadShortLinks(...args);
}
