"use server";

import { saveAccountName as save } from "@/lib/server/account/name";

export async function saveAccountName(input: Parameters<typeof save>[0]) {
  return save(input);
}
