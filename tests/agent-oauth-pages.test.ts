import { describe, expect, mock, test } from "bun:test";

let verified = "";
let session: unknown = { user: { id: "user" } };
let validSignature = true;
mock.module("next/headers", () => ({ headers: async () => new Headers() }));
mock.module("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
  notFound: () => {
    throw new Error("not found");
  },
}));
mock.module("next/link", () => ({ default: () => null }));
mock.module("@better-auth/oauth-provider", () => ({
  verifyOAuthQueryParams: async (query: string) => {
    verified = query;
    return validSignature;
  },
}));
mock.module("@/lib/server/auth", () => ({
  AUTH_ISSUER: "https://app.example/api/auth",
  MCP_RESOURCE: "https://app.example/api/mcp",
  MCP_SCOPE: "linkeh:manage",
  auth: {
    $context: Promise.resolve({ secret: "test" }),
    api: {
      getSession: async () => session,
      getOAuthClientPublic: async () => ({
        client_name: "Client",
        redirect_uris: ["https://first.example/callback", "https://second.example/callback"],
      }),
    },
  },
}));

const { default: ConsentPage } = await import("@/app/account/consent/page");
const { default: LoginPage } = await import("@/app/login/page");

describe("OAuth authorization pages", () => {
  test("preserves all signed parameters and displays the requested redirect host", async () => {
    const element = await ConsentPage({
      searchParams: Promise.resolve({
        client_id: "client",
        redirect_uri: "https://second.example/callback",
        ba_param: ["first", "second"],
        scope: "linkeh:manage",
      }),
    });
    expect(new URLSearchParams(verified).getAll("ba_param")).toEqual(["first", "second"]);
    expect(element.props.host).toBe("second.example");
    const fallback = await ConsentPage({ searchParams: Promise.resolve({ client_id: "client" }) });
    expect(fallback.props.host).toBe("first.example");
    validSignature = false;
    await expect(ConsentPage({ searchParams: Promise.resolve({}) })).rejects.toThrow("not found");
    validSignature = true;
  });

  test("resumes a signed login with repeated parameters intact", async () => {
    try {
      await LoginPage({ searchParams: Promise.resolve({ sig: "signed", ba_param: ["a", "b"] }) });
      throw new Error("Expected redirect");
    } catch (error) {
      const url = (error as Error).message.replace("redirect:", "");
      expect(url.startsWith("/api/auth/oauth2/authorize?")).toBe(true);
      expect(new URL(url, "https://app.example").searchParams.getAll("ba_param")).toEqual([
        "a",
        "b",
      ]);
    }
  });

  test("renders passkey login for signed requests requiring reauthentication", async () => {
    for (const extra of [{ prompt: "login" }, { max_age: "0" }, { max_age: "60" }]) {
      const element = await LoginPage({
        searchParams: Promise.resolve({ sig: "signed", ...extra }),
      });
      expect(element.props.returnPath).toBe("/dashboard");
    }
  });

  test("preserves the signed authorization request when consent requires signing in again", async () => {
    session = null;
    try {
      await expect(
        ConsentPage({
          searchParams: Promise.resolve({
            sig: "signed",
            client_id: "client",
            redirect_uri: "https://second.example/callback",
            ba_param: ["a", "b"],
          }),
        }),
      ).rejects.toThrow(
        "redirect:/login?sig=signed&client_id=client&redirect_uri=https%3A%2F%2Fsecond.example%2Fcallback&ba_param=a&ba_param=b",
      );
    } finally {
      session = { user: { id: "user" } };
    }
  });
});
