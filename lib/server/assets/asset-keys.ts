export function isSafeAssetKey(key: string): boolean {
  return /^profiles\/[0-9a-f-]{36}\.(?:jpg|png|webp|avif|gif)$/i.test(key);
}
