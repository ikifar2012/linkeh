/** Add HTTPS to ordinary web addresses without rewriting explicit schemes or local asset paths. */
export function normalizeWebAddress(input: string): string {
  const value = input.trim();
  if (!value) return "";
  if (value.startsWith("//")) return `https:${value}`;
  if (value.startsWith("/")) return value;
  const hostWithPort = /^[a-z\d-]+(?:\.[a-z\d-]+)+:\d+(?:[/?#]|$)/i.test(value);
  if (!hostWithPort && /^[a-z][a-z\d+.-]*:/i.test(value)) return value;
  return `https://${value}`;
}
