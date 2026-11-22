import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { squareCropPlacement } from "./image-crop";

describe("square image crop", () => {
  it("positions landscape and portrait images to match the square preview", () => {
    assert.deepEqual(squareCropPlacement(1000, 500, 512, { x: 0, y: 50 }, 1), {
      x: 0,
      y: 0,
      width: 1024,
      height: 512,
    });
    assert.deepEqual(squareCropPlacement(500, 1000, 512, { x: 50, y: 100 }, 1), {
      x: 0,
      y: -512,
      width: 512,
      height: 1024,
    });
  });

  it("zooms around the center of the preview", () => {
    assert.deepEqual(squareCropPlacement(500, 500, 512, { x: 50, y: 50 }, 2), {
      x: -256,
      y: -256,
      width: 1024,
      height: 1024,
    });
    assert.deepEqual(squareCropPlacement(500, 500, 512, { x: 100, y: 0 }, 2), {
      x: -512,
      y: 0,
      width: 1024,
      height: 1024,
    });
  });
});
