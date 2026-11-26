/** Find only the locally served font subsets needed for these code points. */
export function fontSubsetsForCharacters(
  css: string,
  characters: number[],
): Array<{ url: string; covers: number[] }> {
  const results: Array<{ url: string; covers: number[] }> = [];
  for (const match of css.matchAll(/@font-face\s*\{([^}]*)\}/g)) {
    const body = match[1];
    if (!/font-weight:\s*400\s*;/.test(body)) continue;
    const url = body.match(/url\(["']?(\/api\/fonts\/file\?path=[^"')]+)["']?\)/)?.[1];
    const ranges = body.match(/unicode-range:\s*([^;]+);/)?.[1];
    if (!url || !ranges) continue;
    const intervals = ranges.split(",").flatMap((part) => {
      const range = part.trim().match(/^U\+([0-9a-f?]+)(?:-([0-9a-f]+))?$/i);
      if (!range) return [];
      const start = parseInt(range[1].replaceAll("?", "0"), 16);
      const end = range[2] ? parseInt(range[2], 16) : parseInt(range[1].replaceAll("?", "f"), 16);
      return [[start, end] as const];
    });
    const covers = characters.filter((character) =>
      intervals.some(([start, end]) => character >= start && character <= end),
    );
    if (covers.length) results.push({ url, covers });
  }
  return results;
}

export async function loadReportFallbackFonts(characters: number[]): Promise<Uint8Array[]> {
  const { default: decompress } = await import("woff2-encoder/decompress");
  const remaining = new Set(characters);
  const fonts: Uint8Array[] = [];
  for (const family of ["Noto Sans SC", "Noto Sans JP", "Noto Sans KR", "Noto Sans Symbols 2"]) {
    if (!remaining.size || fonts.length >= 16) break;
    const response = await fetch(`/api/fonts/css?family=${encodeURIComponent(family)}`);
    if (!response.ok) continue;
    const subsets = fontSubsetsForCharacters(await response.text(), [...remaining]);
    for (const subset of subsets) {
      if (fonts.length >= 16 || !subset.covers.some((character) => remaining.has(character)))
        continue;
      const file = await fetch(subset.url);
      if (!file.ok) continue;
      fonts.push(await decompress(await file.arrayBuffer()));
      subset.covers.forEach((character) => remaining.delete(character));
    }
  }
  return fonts;
}
