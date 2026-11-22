import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { readTitle } from "./use-link-title";

const originalFetch = globalThis.fetch;
const originalDocument = Object.getOwnPropertyDescriptor(globalThis, "document");

afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalDocument) Object.defineProperty(globalThis, "document", originalDocument);
  else Reflect.deleteProperty(globalThis, "document");
});

describe("page title lookup", () => {
  it("extracts a title with no credentials or referrer", async () => {
    let options: RequestInit | undefined;
    globalThis.fetch = (async (_url, init) => {
      options = init;
      return new Response("<html><head><title>  Example   title  </title></head></html>", {
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }) as typeof fetch;
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: {
        createElement: () => ({
          innerHTML: "",
          get value() {
            return this.innerHTML;
          },
        }),
      },
    });
    assert.equal(
      await readTitle("https://example.com", new AbortController().signal),
      "Example title",
    );
    assert.equal(options?.credentials, "omit");
    assert.equal(options?.referrerPolicy, "no-referrer");
    assert.equal(options?.redirect, "error");
  });

  it("reports missing or non-HTML titles rather than fabricating one", async () => {
    globalThis.fetch = (async () =>
      new Response("<html><head></head></html>", {
        headers: { "content-type": "text/html" },
      })) as typeof fetch;
    assert.equal(await readTitle("https://example.com", new AbortController().signal), null);
    globalThis.fetch = (async () =>
      new Response("{}", { headers: { "content-type": "application/json" } })) as typeof fetch;
    await assert.rejects(() => readTitle("https://example.com", new AbortController().signal));
  });
});
