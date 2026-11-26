export async function socialTargetKey(platform: string, url: string): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify([platform, url]));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function findSocialTarget<T extends { platform: string; url: string }>(
  items: T[],
  key: string,
): Promise<T | null> {
  const candidates = await Promise.all(
    items.map(async (item) => ({ item, key: await socialTargetKey(item.platform, item.url) })),
  );
  return candidates.find((candidate) => candidate.key === key)?.item ?? null;
}
