import { copyFile, mkdir, readFile, readdir, unlink, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const source = new URL("../node_modules/@scalar/api-reference/", import.meta.url);
const client = await readFile(new URL("linkeh-api-docs.js", import.meta.url));
const bundle = await readFile(new URL("dist/browser/standalone.js", source));
const hash = createHash("sha256").update(client).update(bundle).digest("hex").slice(0, 20);
const output = new URL("../public/agent-docs/", import.meta.url);
await mkdir(output, { recursive: true });
for (const file of await readdir(output)) {
  if (/^[a-f0-9]{20}\.js$/.test(file) && file !== hash + ".js") await unlink(new URL(file, output));
}
await writeFile(
  new URL(hash + ".js", output),
  Buffer.concat([client, Buffer.from("\n;\n"), bundle]),
);
for (const name of ["LICENSE", "THIRD_PARTY_NOTICES"])
  await copyFile(new URL(name, source), new URL(name, output));
await writeFile(
  new URL("../lib/server/agents/scalar-asset.js", import.meta.url),
  `export default "/agent-docs/${hash}.js";\n`,
);
