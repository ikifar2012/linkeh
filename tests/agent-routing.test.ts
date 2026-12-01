import { describe, expect, mock, test } from "bun:test";

mock.module("cloudflare:workers", () => ({
  env: { BASE_DOMAIN: "linkeh.ca", APP_URL: "https://app.linkeh.ca/" },
}));
mock.module("@/lib/server/domains/resolve", () => ({
  resolveHostname: async () => ({ kind: "marketing" }),
}));
mock.module("@/lib/server/profile/view", () => ({ getPublishedProfile: async () => null }));
mock.module("next/server", () => ({
  NextResponse: {
    next: () => ({ kind: "next" }),
    redirect: (url: URL) => ({ kind: "redirect", url: url.toString() }),
    rewrite: (url: URL) => ({ kind: "rewrite", url: url.toString() }),
  },
}));

const { GET } = await import("@/app/llms.txt/route");
const { proxy } = await import("@/proxy");

function request(url: string) {
  const parsed = new URL(url);
  return {
    headers: new Headers(),
    nextUrl: Object.assign(parsed, { clone: () => new URL(parsed) }),
  } as Parameters<typeof proxy>[0];
}

describe("agent discovery and routing", () => {
  test("advertises only the canonical application endpoints", async () => {
    const body = await (await GET(new Request("https://linkeh.ca/llms.txt"))).text();
    expect(body).toContain("https://app.linkeh.ca/api/mcp");
    expect(body).toContain("https://app.linkeh.ca/api/agent/openapi.json");
    expect(body).not.toContain("https://linkeh.ca/api/mcp");
    expect(body).not.toContain("https://linkeh.ca/api/agent/openapi.json");
  });

  test("preserves consent usernames and custom-domain short links", () => {
    expect(proxy(request("https://linkeh.ca/consent"))).toMatchObject({ kind: "next" });
    expect(proxy(request("https://example.com/consent"))).toMatchObject({
      kind: "rewrite",
      url: "https://example.com/s/consent",
    });
    expect(proxy(request("https://linkeh.ca/account/consent?sig=test"))).toMatchObject({
      kind: "redirect",
      url: "https://app.linkeh.ca/account/consent?sig=test",
    });
    expect(proxy(request("http://alice.localhost:5173/account/consent"))).toMatchObject({
      kind: "redirect",
      url: "http://localhost:5173/account/consent",
    });
  });
});
