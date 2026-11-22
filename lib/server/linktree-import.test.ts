import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { fetchLinktreeImport } from "./linktree-import";

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
});
const profile =
  '<script id="__NEXT_DATA__">{"props":{"pageProps":{"account":{},"links":[]}}}</script>';

describe("Linktree fetch boundaries", () => {
  it("never fetches an unapproved host", async () => {
    let calls = 0;
    globalThis.fetch = (async () => {
      calls++;
      return new Response();
    }) as typeof fetch;
    const result = await fetchLinktreeImport("https://127.0.0.1/private");
    assert.equal(result.ok, false);
    assert.equal(calls, 0);
  });
  it("rejects redirects off Linktree before following them", async () => {
    let calls = 0;
    globalThis.fetch = (async () => {
      calls++;
      return new Response(null, {
        status: 302,
        headers: { location: "https://127.0.0.1/private" },
      });
    }) as typeof fetch;
    const result = await fetchLinktreeImport("https://linktr.ee/example");
    assert.equal(result.ok, false);
    assert.equal(calls, 1);
  });
  it("limits redirect loops", async () => {
    let calls = 0;
    globalThis.fetch = (async () => {
      calls++;
      return new Response(null, { status: 302, headers: { location: "/example" } });
    }) as typeof fetch;
    const result = await fetchLinktreeImport("https://linktr.ee/example");
    assert.equal(result.ok, false);
    assert.equal(calls, 4);
  });
  it("stops reading oversized responses", async () => {
    globalThis.fetch = (async () =>
      new Response("x".repeat(2_500_001), {
        headers: { "content-type": "text/html" },
      })) as typeof fetch;
    const result = await fetchLinktreeImport("https://linktr.ee/example");
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.error, /too large/);
  });
  it("rejects non-HTML and failed responses", async () => {
    for (const response of [
      new Response(profile, { headers: { "content-type": "application/json" } }),
      new Response("Blocked", { status: 403 }),
    ]) {
      globalThis.fetch = (async () => response) as typeof fetch;
      assert.equal((await fetchLinktreeImport("https://linktr.ee/example")).ok, false);
    }
  });
  it("turns timeouts into a useful retry message", async () => {
    globalThis.fetch = (async () => {
      throw new DOMException("Timed out", "TimeoutError");
    }) as typeof fetch;
    const result = await fetchLinktreeImport("https://linktr.ee/example");
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.error, /too long/);
  });
});
