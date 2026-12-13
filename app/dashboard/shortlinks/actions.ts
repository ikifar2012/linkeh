"use server";

import * as service from "@/lib/server/shortlinks/manage";

export async function saveShortLink(form: FormData) {
  return service.saveShortLink(form);
}

export async function setShortLinkActive(...args: Parameters<typeof service.setShortLinkActive>) {
  return service.setShortLinkActive(...args);
}

export async function loadShortLinks(...args: Parameters<typeof service.loadShortLinks>) {
  return service.loadShortLinks(...args);
}
