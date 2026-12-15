import { copyFile, mkdir } from "node:fs/promises";

const source = new URL("../node_modules/swagger-ui-dist/", import.meta.url);
const output = new URL("../public/swagger-ui/", import.meta.url);
await mkdir(output, { recursive: true });
for (const name of [
  "swagger-ui-bundle.js",
  "swagger-ui.css",
  "swagger-ui-bundle.js.LICENSE.txt",
  "LICENSE",
  "NOTICE",
]) {
  await copyFile(new URL(name, source), new URL(name, output));
}
