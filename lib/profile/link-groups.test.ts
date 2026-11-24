import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { defaultProfileDocument, profileDocumentV1Schema } from "./schema";

describe("link groups", () => {
  it("accepts older profiles and validates group references", () => {
    assert.equal(profileDocumentV1Schema.safeParse(defaultProfileDocument).success, true);
    const document = {
      ...defaultProfileDocument,
      linkGroups: [{ id: "work", name: "Work" }],
      blocks: [
        {
          id: "link",
          enabled: true,
          type: "link",
          style: {},
          data: { title: "Portfolio", url: "https://example.com", groupId: "work" },
        },
      ],
    };
    assert.equal(profileDocumentV1Schema.safeParse(document).success, true);
    assert.equal(profileDocumentV1Schema.safeParse({ ...document, linkGroups: [] }).success, false);
    assert.equal(
      profileDocumentV1Schema.safeParse({
        ...document,
        linkGroups: [document.linkGroups[0], document.linkGroups[0]],
      }).success,
      false,
    );
  });
});
