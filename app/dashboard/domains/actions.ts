"use server";

import * as service from "@/lib/server/domains/actions";

export async function listCustomDomains(...args: Parameters<typeof service.listCustomDomains>) {
  return service.listCustomDomains(...args);
}

export async function addCustomDomain(...args: Parameters<typeof service.addCustomDomain>) {
  return service.addCustomDomain(...args);
}

export async function removeCustomDomain(...args: Parameters<typeof service.removeCustomDomain>) {
  return service.removeCustomDomain(...args);
}

export async function connectDomainDns(...args: Parameters<typeof service.connectDomainDns>) {
  return service.connectDomainDns(...args);
}

export async function refreshCustomDomain(...args: Parameters<typeof service.refreshCustomDomain>) {
  return service.refreshCustomDomain(...args);
}

export async function pollCustomDomain(...args: Parameters<typeof service.pollCustomDomain>) {
  return service.pollCustomDomain(...args);
}

export async function saveLinkehAddress(...args: Parameters<typeof service.saveLinkehAddress>) {
  return service.saveLinkehAddress(...args);
}
