import { spawnSync } from "node:child_process";
import process from "node:process";
import console from "node:console";

const cf = "node_modules/cf/bin/cf";
const wrangler = "node_modules/wrangler/bin/wrangler.js";
const databaseName = "linkeh";
const queues = ["linkeh-build-events", "linkeh-build-events-dlq"];
const uuidPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

if (process.argv.includes("--dry-run")) {
  throw new Error(
    "Use bun run build and cf deploy --prebuilt --mode production --dry-run to validate without provisioning or migrations.",
  );
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    stdio: options.capture ? ["ignore", "pipe", "inherit"] : "inherit",
    encoding: "utf8",
    env: process.env,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
  return result.stdout;
}

function cfJson(args) {
  return JSON.parse(run(process.execPath, [cf, ...args], { capture: true }));
}

for (const queue of queues) {
  console.log(`Ensuring Cloudflare Queue ${queue} exists...`);
  const result = spawnSync(process.execPath, [wrangler, "queues", "create", queue], {
    encoding: "utf8",
    env: process.env,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    const output = `${result.stdout ?? ""}\n${result.stderr ?? ""}`;
    if (!/already exists|queue name '[^']+' is already taken[^\n]*\[code: 11009\]/i.test(output)) {
      process.stderr.write(output);
      process.exit(result.status ?? 1);
    }
    console.log(`Cloudflare Queue ${queue} already exists.`);
  }
}

let databaseId = process.env.CLOUDFLARE_D1_DATABASE_ID;
if (!databaseId) {
  const matches = cfJson(["d1", "list", "--name", databaseName, "--per-page", "100"]).filter(
    (database) => database.name === databaseName,
  );
  if (matches.length > 1)
    throw new Error(
      `More than one D1 database is named ${databaseName}; set CLOUDFLARE_D1_DATABASE_ID.`,
    );
  if (matches.length === 1) {
    databaseId = matches[0].uuid;
  } else {
    console.log(`Creating D1 database ${databaseName}...`);
    databaseId = cfJson(["d1", "create", "--name", databaseName]).uuid;
  }
}
if (!databaseId || !uuidPattern.test(databaseId))
  throw new Error("Could not determine a valid D1 database ID.");
process.env.CLOUDFLARE_D1_DATABASE_ID = databaseId;
console.log("Applying D1 migrations before deployment...");
run(process.execPath, [cf, "d1", "migrations", "apply", databaseId, "--dir", "migrations"]);
run("bun", ["run", "build"]);
// The checked-in configuration is authoritative for automated deployments.
process.env.CI = "true";
run(process.execPath, [
  cf,
  "deploy",
  "--prebuilt",
  "--mode",
  "production",
  ...process.argv.slice(2),
]);
