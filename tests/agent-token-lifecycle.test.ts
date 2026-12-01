import { expect, test } from "bun:test";

test("token lifecycle and expired-session actions", () => {
  // Run separately because the HTTP suite replaces the token module with a mock.
  const result = Bun.spawnSync(
    [process.execPath, "test", "./tests/fixtures/agent-token-lifecycle.ts"],
    {
      cwd: new URL("..", import.meta.url).pathname,
    },
  );
  expect(result.exitCode, result.stderr.toString()).toBe(0);
});
