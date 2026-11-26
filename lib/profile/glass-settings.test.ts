import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { defaultProfileDocument, profileDocumentV1Schema } from "./schema";
import { defaultGlassSettings, resolveGlassSettings } from "./theme";

describe("profile glass settings", () => {
  it("keeps old profiles looking the same and applies per-block overrides", () => {
    const original = profileDocumentV1Schema.parse(defaultProfileDocument);
    assert.deepEqual(resolveGlassSettings(original.theme), defaultGlassSettings);
    const pageGlass = { tint: 0.4, blur: 5, refraction: 0.8, swell: false };
    const blockGlass = { tint: 0.2, blur: 1, refraction: 0.3, swell: true };
    const saved = profileDocumentV1Schema.parse({
      ...original,
      theme: { ...original.theme, glass: pageGlass },
      blocks: [
        {
          id: "link",
          type: "link",
          enabled: true,
          style: { glass: blockGlass },
          data: { title: "Link", url: "https://example.com" },
        },
      ],
    });
    const reloaded = profileDocumentV1Schema.parse(JSON.parse(JSON.stringify(saved)));
    assert.deepEqual(resolveGlassSettings(reloaded.theme), pageGlass);
    assert.deepEqual(
      resolveGlassSettings(reloaded.theme, reloaded.blocks[0].style.glass),
      blockGlass,
    );
    assert.deepEqual(resolveGlassSettings(reloaded.theme, undefined), pageGlass);
  });

  it("rejects out-of-range glass settings", () => {
    assert.equal(
      profileDocumentV1Schema.safeParse({
        ...defaultProfileDocument,
        theme: { ...defaultProfileDocument.theme, glass: { ...defaultGlassSettings, tint: 2 } },
      }).success,
      false,
    );
  });
});
