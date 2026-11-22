import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { normalizeWebAddress, webLinkSchema } from "./url";
import { profileMediaUrl } from "./address";

describe("web link validation", () => {
  it("upgrades HTTP addresses and preserves HTTPS or local paths", () => {
    assert.equal(normalizeWebAddress("example.com/path"), "https://example.com/path");
    assert.equal(normalizeWebAddress("//example.com/path"), "https://example.com/path");
    assert.equal(normalizeWebAddress("http://example.com"), "https://example.com");
    assert.equal(normalizeWebAddress("HTTP://example.com"), "https://example.com");
    assert.equal(normalizeWebAddress("https://example.com"), "https://example.com");
    assert.equal(normalizeWebAddress("/api/media/image.png"), "/api/media/image.png");
  });

  describe("profile media URL", () => {
    it("uses the current local host for relative media", () => {
      const media = "/api/media/profiles/test.webp";
      assert.equal(
        profileMediaUrl(media, "alice.localhost:5173", "localhost", "http://localhost:5173"),
        "http://alice.localhost:5173/api/media/profiles/test.webp",
      );
      assert.equal(
        profileMediaUrl(media, "localhost:5173", "localhost", "http://localhost:5173"),
        "http://localhost:5173/api/media/profiles/test.webp",
      );
    });

    it("keeps external media and production behavior unchanged", () => {
      assert.equal(
        profileMediaUrl(
          "https://images.example.com/photo.webp",
          "alice.localhost:5173",
          "localhost",
          "http://localhost:5173",
        ),
        "https://images.example.com/photo.webp",
      );
      assert.equal(
        profileMediaUrl(
          "/api/media/profiles/test.webp",
          "alice.example.com",
          "example.com",
          "https://example.com",
        ),
        "https://example.com/api/media/profiles/test.webp",
      );
      assert.equal(
        profileMediaUrl(
          "/api/media/profiles/test.webp",
          "evil.test",
          "localhost",
          "http://localhost:5173",
        ),
        "http://localhost:5173/api/media/profiles/test.webp",
      );
    });
  });

  it("upgrades validated HTTP links and rejects unsafe or credential-bearing URLs", () => {
    assert.equal(webLinkSchema.parse("https://example.com/path"), "https://example.com/path");
    assert.equal(webLinkSchema.parse("http://example.com/path"), "https://example.com/path");
    for (const value of [
      "",
      "example.com",
      "javascript:alert(1)",
      "ftp://example.com/file",
      "https://user:pass@example.com",
    ])
      assert.equal(webLinkSchema.safeParse(value).success, false);
  });
});
