import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { normalizeWebAddress, webLinkSchema } from "./url";
import { profileMediaUrl } from "./address";
import { defaultProfileDocument, profileDocumentV1Schema } from "./schema";
import { profileExample, profileGenerationPrompt } from "./example";

describe("profile JSON example", () => {
  it("is valid, included in the agent prompt, and matches the documented example", () => {
    assert.deepEqual(profileDocumentV1Schema.parse(profileExample), profileExample);
    assert.ok(profileGenerationPrompt.includes(JSON.stringify(profileExample, null, 2)));
    const readme = readFileSync(new URL("../../README.md", import.meta.url), "utf8");
    const example = readme.match(/## Profile JSON format[\s\S]*?```json\n([\s\S]*?)\n```/);
    assert.ok(example);
    assert.deepEqual(JSON.parse(example[1]), profileExample);
  });
});

describe("web link validation", () => {
  it("upgrades HTTP addresses and preserves HTTPS or local paths", () => {
    assert.equal(normalizeWebAddress("example.com/path"), "https://example.com/path");
    assert.equal(normalizeWebAddress("//example.com/path"), "https://example.com/path");
    assert.equal(normalizeWebAddress("http://example.com"), "https://example.com");
    assert.equal(normalizeWebAddress("HTTP://example.com"), "https://example.com");
    assert.equal(normalizeWebAddress("https://example.com"), "https://example.com");
    assert.equal(normalizeWebAddress("/api/media/image.png"), "/api/media/image.png");
  });

  describe("profile image settings", () => {
    it("accepts independent favicon and avatar crop settings without requiring them in older profiles", () => {
      const old = profileDocumentV1Schema.parse(defaultProfileDocument);
      assert.equal(old.profile.favicon, undefined);
      assert.equal(old.profile.avatarPosition, undefined);
      const updated = profileDocumentV1Schema.parse({
        ...old,
        profile: {
          ...old.profile,
          favicon: "/api/media/profiles/12345678-1234-1234-1234-123456789abc.png",
          avatarPosition: { x: 75, y: 20 },
          avatarZoom: 1.5,
        },
      });
      assert.equal(
        updated.profile.favicon,
        "/api/media/profiles/12345678-1234-1234-1234-123456789abc.png",
      );
      assert.deepEqual(updated.profile.avatarPosition, { x: 75, y: 20 });
      assert.equal(updated.profile.avatarZoom, 1.5);
      assert.equal(
        profileDocumentV1Schema.safeParse({
          ...updated,
          profile: { ...updated.profile, avatarPosition: { x: 101, y: 0 } },
        }).success,
        false,
      );
    });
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
