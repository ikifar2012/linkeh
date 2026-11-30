import { incrementRecoveryLimit, pruneRecoveryLimits } from "./records";
import { recoveryDigest } from "./recovery-tokens";

/** Atomic fixed-window limit; identifiers are keyed hashes, not stored addresses or IPs. */
export async function recoveryRateLimit(
  scope: string,
  value: string,
  limit: number,
  windowMs: number,
) {
  const key = `recovery:${scope}:${await recoveryDigest(value)}`;
  const now = Date.now();
  if (crypto.getRandomValues(new Uint8Array(1))[0] === 0)
    await pruneRecoveryLimits(now - 24 * 60 * 60_000);
  const row = await incrementRecoveryLimit(key, now, windowMs);
  return (row?.count ?? limit + 1) <= limit;
}
