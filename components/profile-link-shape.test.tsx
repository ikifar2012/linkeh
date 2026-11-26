import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { defaultProfileDocument, type ProfileDocument } from "@/lib/profile/schema";
import { PublicProfile } from "./public-profile";

describe("profile link shape", () => {
  it("renders the page shape and respects a per-link override in the preview", () => {
    for (const [shape, radius] of [
      ["square", "0"],
      ["rounded", "18px"],
      ["pill", "9999px"],
    ] as const) {
      const document: ProfileDocument = {
        ...defaultProfileDocument,
        theme: { ...defaultProfileDocument.theme, buttonStyle: shape },
        blocks: [
          {
            id: "default",
            enabled: true,
            type: "link",
            style: {},
            data: { title: "Default", url: "https://example.com" },
          },
          {
            id: "override",
            enabled: true,
            type: "link",
            style: { radius: "small" },
            data: { title: "Override", url: "https://example.com" },
          },
        ],
      };
      const html = renderToStaticMarkup(
        <PublicProfile
          profile={{ username: "test", document, publishedAt: null, analyticsEnabled: false }}
          marketingHref="/"
          preview
        />,
      );
      assert.match(html, new RegExp(`class="profile-link" style="border-radius:${radius}[;"]`));
      assert.match(html, /class="profile-link" style="border-radius:8px[;"]/);
    }
  });
});
