import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { normalizeLinktreeAddress, parseLinktreePage } from "./linktree-import";

const source = "https://linktr.ee/example";
const html = (props: Record<string, unknown>) =>
  `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { pageProps: { account: { isActive: true }, ...props } } })}</script>`;
const link = (url = "https://example.com", extra: Record<string, unknown> = {}) => ({
  type: "CLASSIC",
  title: "Example",
  url,
  ...extra,
});

describe("Linktree import", () => {
  it("normalizes profile addresses without retaining tracking parameters", () => {
    for (const value of [
      "@example",
      "example",
      "linktr.ee/example",
      "https://www.linktr.ee/example/?utm_source=test#section",
    ])
      assert.equal(normalizeLinktreeAddress(value), source);
    assert.equal(normalizeLinktreeAddress("http://linktr.ee/example"), source);
  });
  it("rejects other hosts, credentials, ports, and non-profile paths", () => {
    for (const value of [
      "https://linktr.ee.evil.test/example",
      "https://linktr.ee@127.0.0.1/example",
      "https://user:pass@linktr.ee/example",
      "https://linktr.ee:8443/example",
      "https://linktr.ee/example/more",
      "https://linktr.ee/%2fexample",
    ])
      assert.throws(() => normalizeLinktreeAddress(value));
  });
  it("imports ordinary links and grouped headings in source order", () => {
    const result = parseLinktreePage(
      html({
        links: [
          link(),
          { type: "GROUP", title: "Projects", children: [link("https://example.org")] },
        ],
      }),
      source,
    );
    assert.deepEqual(
      result.blocks.map((block) => block.type),
      ["link", "heading", "link"],
    );
  });
  it("skips unsafe, disabled, protected, and future-scheduled links", () => {
    const result = parseLinktreePage(
      html({
        links: [
          link(),
          link("javascript:alert(1)"),
          link("https://disabled.test", { isEnabled: false }),
          link("https://locked.test", { locked: { reason: "password" } }),
          link("https://gated.test", { rules: { gate: { activeOrder: ["passcode"] } } }),
          link("https://future.test", { scheduleStart: "2035-01-01T00:00:00Z" }),
          link("https://numeric.test", { scheduleStart: 2051222400 }),
        ],
      }),
      source,
      Date.parse("2026-11-21T00:00:00Z"),
    );
    assert.equal(result.blocks.length, 1);
    assert.equal(result.skipped, 6);
  });
  it("does not fall back to account links when the public list is explicitly empty", () => {
    assert.throws(
      () => parseLinktreePage(html({ account: { links: [link()] }, links: [] }), source),
      /No public links/,
    );
  });
  it("rejects protected and unavailable profiles", () => {
    for (const props of [
      { hasPagePassword: true, links: [link()] },
      { pageLockType: "PASSWORD", links: [link()] },
      { account: { isActive: false }, links: [link()] },
    ])
      assert.throws(() => parseLinktreePage(html(props), source));
  });
  it("keeps socials within the import limit and removes duplicate destinations", () => {
    const result = parseLinktreePage(
      html({
        socialLinks: [{ type: "INSTAGRAM", url: "https://instagram.com/example" }],
        links: [
          link("https://instagram.com/example"),
          ...Array.from({ length: 60 }, (_, index) => link(`https://example.com/${index}`)),
        ],
      }),
      source,
    );
    assert.equal(result.blocks.length, 50);
    assert.equal(result.blocks[0].type, "socials");
    assert.equal(result.blocks.filter((block) => block.type === "link").length, 49);
  });
  it("limits imported text and upgrades profile images to HTTPS", () => {
    const result = parseLinktreePage(
      html({
        pageTitle: "x".repeat(90),
        description: "x".repeat(600),
        account: { profilePictureUrl: "http://example.com/photo.jpg" },
        links: [link("https://example.com", { title: "x".repeat(200) })],
      }),
      source,
    );
    assert.equal(result.displayName.length, 80);
    assert.equal(result.bio.length, 500);
    assert.equal(result.avatar, "https://example.com/photo.jpg");
    assert.equal(result.blocks[0].type === "link" && result.blocks[0].data.title.length, 120);
  });
  it("rejects missing or malformed public profile data", () => {
    for (const markup of [
      "<html>Not a profile</html>",
      '<script id="__NEXT_DATA__">invalid</script>',
      html({ links: [] }),
    ])
      assert.throws(() => parseLinktreePage(markup, source));
  });
});
