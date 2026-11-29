"use server";

import * as service from "@/lib/server/recovery/actions";

export async function prepareRecoveryEmailChange(
  ...args: Parameters<typeof service.prepareRecoveryEmailChange>
) {
  return service.prepareRecoveryEmailChange(...args);
}

export async function recoveryEmailStatus(...args: Parameters<typeof service.recoveryEmailStatus>) {
  return service.recoveryEmailStatus(...args);
}

export async function sendRecoveryVerification(
  ...args: Parameters<typeof service.sendRecoveryVerification>
) {
  return service.sendRecoveryVerification(...args);
}

export async function verifyRecoveryEmail(...args: Parameters<typeof service.verifyRecoveryEmail>) {
  return service.verifyRecoveryEmail(...args);
}

export async function requestPasskeyRecovery(
  ...args: Parameters<typeof service.requestPasskeyRecovery>
) {
  return service.requestPasskeyRecovery(...args);
}
