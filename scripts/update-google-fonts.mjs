/* global fetch, URL, console */
// Refresh the checked-in searchable catalog from Google Fonts' metadata.
import { writeFile } from "node:fs/promises";

const response = await fetch("https://fonts.google.com/metadata/fonts");
if (!response.ok) throw new Error(`Google Fonts metadata returned ${response.status}`);
const metadata = await response.json();
const families = metadata.familyMetadataList
  .map((item) => item.family)
  .sort((a, b) => a.localeCompare(b));
if (families.length < 1000 || families.some((name) => !/^[\p{L}\p{N} .-]{1,100}$/u.test(name))) {
  throw new Error("Google Fonts metadata has an unexpected format.");
}
await writeFile(
  new URL("../lib/profile/google-fonts.json", import.meta.url),
  `${JSON.stringify(families)}\n`,
);
const weights = Object.fromEntries(
  metadata.familyMetadataList
    .map((item) => [item.family, ["400", "600", "700"].filter((weight) => item.fonts[weight])])
    .filter(([, supported]) => supported.length > 1)
    .sort(([a], [b]) => a.localeCompare(b)),
);
await writeFile(
  new URL("../lib/profile/google-font-weights.json", import.meta.url),
  `${JSON.stringify(weights)}\n`,
);
console.log(`Updated ${families.length} Google Font families.`);
