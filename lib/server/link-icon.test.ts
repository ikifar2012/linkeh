import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { fetchLinkIcon } from "./link-icon";

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("favicon proxy", () => {
  it("rejects unapproved inputs before fetching", async () => {
    let calls = 0;
    globalThis.fetch = (async () => {
      calls++;
      return new Response();
    }) as typeof fetch;
    assert.equal((await fetchLinkIcon("http://127.0.0.1/private")).status, 400);
    assert.equal(calls, 0);
  });
  it("fetches only the fixed provider and returns a cacheable icon", async () => {
    let target = "";
    let mode: RequestRedirect | undefined;
    globalThis.fetch = (async (input, init) => {
      target = String(input);
      mode = init?.redirect;
      return new Response(new Uint8Array([0, 0, 1, 0]), {
        headers: { "content-type": "image/x-icon" },
      });
    }) as typeof fetch;
    const response = await fetchLinkIcon("example.com");
    assert.equal(target, "https://icons.duckduckgo.com/ip3/example.com.ico");
    assert.equal(mode, "manual");
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "image/x-icon");
    assert.match(response.headers.get("cache-control") ?? "", /max-age=86400/);
    assert.equal((await response.arrayBuffer()).byteLength, 4);
  });
  it("rejects redirects, HTML, and oversized icon responses", async () => {
    for (const upstream of [
      new Response(null, { status: 302, headers: { location: "http://127.0.0.1" } }),
      new Response("<html>Blocked</html>", { headers: { "content-type": "text/html" } }),
      new Response(new Uint8Array(128 * 1024 + 1), { headers: { "content-type": "image/png" } }),
    ]) {
      globalThis.fetch = (async () => upstream) as typeof fetch;
      assert.equal((await fetchLinkIcon("example.com")).status, 404);
    }
  });
  it("allows the client fallback when the provider fails", async () => {
    globalThis.fetch = (async () => {
      throw new Error("Unavailable");
    }) as typeof fetch;
    const response = await fetchLinkIcon("example.com");
    assert.equal(response.status, 404);
    assert.equal(response.headers.get("cache-control"), "public, max-age=300");
  });
});
