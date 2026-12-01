import { describe, expect, mock, test } from "bun:test";
import { defaultProfileDocument } from "@/lib/profile/schema";

const runtime = { DB: {}, BASE_DOMAIN: "linkeh.ca", APP_URL: "https://app.linkeh.ca" };
let document = structuredClone(defaultProfileDocument);
let publication: { ok: true } | { ok: false; error: string } = { ok: true };
let publicationThrows = false;
let draftUsername = "alice";
const page = { id: "page", username: "alice", status: "active" };
let saved: unknown;

mock.module("cloudflare:workers", () => ({ env: runtime }));
mock.module("drizzle-orm/d1", () => ({
  drizzle: () => ({
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => [
            {
              draftJson: JSON.stringify(document),
              draftUsername,
              draftRevision: 1,
              publishedJson: "{}",
            },
          ],
        }),
      }),
    }),
  }),
}));
mock.module("@/lib/server/profile/selected", () => ({ listOwnedProfiles: async () => [page] }));
mock.module("@/lib/server/recovery/requirement", () => ({
  recoverySetupRequired: async () => false,
}));
mock.module("@/lib/server/profile/editor", () => ({
  saveProfileForUser: async (_user: string, input: { document: unknown }) => {
    saved = input.document;
    return { ok: true, revision: 2 };
  },
  publishProfileForUser: async () => {
    if (publicationThrows) throw new Error("Uncertain publication");
    return publication;
  },
}));
mock.module("@/lib/server/billing/paid-access", () => ({ hasPaidAccess: async () => true }));
mock.module("@/lib/server/shortlinks/create", () => ({
  createShortLinkForProfile: async () => ({}),
}));

const { addLink, removeLink, listPages } = (await import(
  "../lib/server/agents/operations.ts" + "?real"
)) as typeof import("@/lib/server/agents/operations");

describe("agent mutations and addresses", () => {
  test("uses public production and local profile hosts", async () => {
    expect(await listPages("user")).toMatchObject({
      data: { pages: [{ url: "https://alice.linkeh.ca" }] },
    });
    runtime.BASE_DOMAIN = "localhost";
    runtime.APP_URL = "http://localhost:5173";
    expect(await listPages("user")).toMatchObject({
      data: { pages: [{ url: "http://alice.localhost:5173" }] },
    });
    runtime.BASE_DOMAIN = "linkeh.ca";
    runtime.APP_URL = "https://app.linkeh.ca";
  });

  test("returns the new username only after successful publication", async () => {
    draftUsername = "bob";
    try {
      const input = { title: "Example", url: "https://example.com" };
      expect(await addLink("user", input)).toMatchObject({
        data: { page: "bob", published: true },
      });
      expect(await addLink("user", { ...input, publish: false })).toMatchObject({
        data: { page: "alice", published: false },
      });
      publication = { ok: false, error: "Publication failed" };
      expect(await addLink("user", input)).toMatchObject({
        data: { page: "alice", published: false },
      });
    } finally {
      draftUsername = "alice";
      publication = { ok: true };
    }
  });

  test("returns the saved link ID and publication error without retrying", async () => {
    publication = { ok: false, error: "changed in another session" };
    const result = await addLink("user", { title: "Example", url: "https://example.com" });
    expect(result).toMatchObject({
      ok: true,
      data: { page: "alice", published: false, publicationError: "changed in another session" },
    });
    if (!result.ok) throw new Error("Expected a saved mutation");
    const id = (result.data as { id: string }).id;
    expect(id).toStartWith("agent-");
    expect(saved).toMatchObject({ blocks: [{ id }] });
    document = saved as typeof document;
    const removal = await removeLink("user", { id });
    expect(removal).toMatchObject({
      ok: true,
      data: { id, published: false, publicationError: "changed in another session" },
    });
    expect(saved).toMatchObject({ blocks: [] });
  });

  test("preserves the mutation ID if the publication outcome is unknown", async () => {
    document = structuredClone(defaultProfileDocument);
    publicationThrows = true;
    const result = await addLink("user", { title: "Example", url: "https://example.com" });
    expect(result).toMatchObject({
      ok: true,
      data: { published: null, publicationError: expect.stringContaining("unknown") },
    });
    if (!result.ok) throw new Error("Expected a saved mutation");
    expect(saved).toMatchObject({ blocks: [{ id: (result.data as { id: string }).id }] });
    publicationThrows = false;
  });
});
