import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

test("one account manages independent pages with owner-scoped actions", () => {
  const result = spawnSync("bun", ["run", "tests/multiple-pages.scenario.ts"], {
    cwd: process.cwd(),
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Multiple-page integration scenario passed/);
});
