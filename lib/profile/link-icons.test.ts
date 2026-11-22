import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { linkHostname, publicFaviconHost, socialPlatformForLink } from "./link-icons";

describe("link icons", () => {
  it("recognizes social domains and their subdomains", () => {
    for (const [url, platform] of [
      ["https://www.instagram.com/example", "instagram"],
      ["https://youtu.be/example", "youtube"],
      ["https://music.youtube.com/watch?v=example", "youtube"],
      ["https://open.spotify.com/artist/example", "spotify"],
      ["https://github.com/example", "github"],
      ["https://x.com/example", "x"],
    ])
      assert.equal(socialPlatformForLink(url), platform);
  });
  it("does not treat lookalike hostnames or query strings as social platforms", () => {
    for (const url of [
      "https://instagram.com.evil.test",
      "https://notinstagram.com",
      "https://example.com/?site=github.com",
      "javascript:alert(1)",
    ])
      assert.equal(socialPlatformForLink(url), undefined);
  });
  it("extracts only the hostname from a full destination", () => {
    assert.equal(
      linkHostname("https://example.com/private/path?token=secret#section"),
      "example.com",
    );
    assert.equal(linkHostname("invalid"), undefined);
  });
  it("normalizes public domains and rejects URLs, private hosts, and IP literals", () => {
    assert.equal(publicFaviconHost("EXAMPLE.COM."), "example.com");
    for (const host of [
      "https://example.com",
      "example.com/path",
      "example.com?key=value",
      "user@example.com",
      "localhost",
      "example.local",
      "example.test",
      "127.0.0.1",
      "[::1]",
      "example.com:8080",
      "-bad.example.com",
    ])
      assert.equal(publicFaviconHost(host), undefined);
  });
});
