"use server";

import * as service from "@/lib/server/pages/manage";

export async function selectPage(...args: Parameters<typeof service.selectPage>) {
  return service.selectPage(...args);
}

export async function createPage(...args: Parameters<typeof service.createPage>) {
  return service.createPage(...args);
}
