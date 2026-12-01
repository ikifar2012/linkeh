import { describe, expect, mock, test } from "bun:test";

let claims: Record<string, unknown> = {};
let grant: { id: string; userId: string; clientId: string } | null = null;
let deleting = false;
const adapter = {
  findOne: async ({ where }: { where: { field: string; value: string }[] }) =>
    grant && where.every(({ field, value }) => grant?.[field as keyof typeof grant] === value)
      ? grant
      : null,
};

mock.module("@better-auth/mcp", () => ({
  mcp: (options: unknown) => options,
  requireMcpAuth:
    (_auth: unknown, handler: (request: Request, claims: unknown) => Promise<Response>) =>
    (request: Request) =>
      handler(request, claims),
}));
mock.module("@/lib/server/auth", () => ({
  auth: { $context: Promise.resolve({ adapter }) },
  AUTH_ISSUER: "https://app.example/api/auth",
  MCP_RESOURCE: "https://app.example/api/mcp",
  MCP_SCOPE: "linkeh:manage",
}));
mock.module("@/lib/server/account/queries", () => ({
  isAccountDeleting: async () => deleting,
}));
mock.module("@/lib/server/agents/tokens", () => ({
  authenticateAgent: async () => ({ ok: false }),
}));

const { readJsonBody, withAgent } = await import("@/lib/server/agents/http");

describe("agent request handling", () => {
  test("checks the exact consent for verified OAuth claims, including after reconnecting", async () => {
    const request = new Request("https://app.example/api/mcp");
    const run = async (id: string) => new Response(id);
    claims = { sub: "user", client_id: "client", linkeh_consent_id: "old" };
    grant = { id: "old", userId: "user", clientId: "client" };
    expect(await (await withAgent(request, run)).text()).toBe("user");
    grant = null;
    const revoked = await withAgent(request, run);
    expect(revoked.status).toBe(401);
    expect(revoked.headers.get("WWW-Authenticate")).toContain('error="invalid_token"');
    expect(revoked.headers.get("WWW-Authenticate")).toContain(
      "https://app.example/.well-known/oauth-protected-resource/api/mcp",
    );
    grant = { id: "new", userId: "user", clientId: "client" };
    expect((await withAgent(request, run)).status).toBe(401);
    claims = { sub: "user", client_id: "client", linkeh_consent_id: "new" };
    expect((await withAgent(request, run)).status).toBe(200);
    grant = { id: "new", userId: "other", clientId: "client" };
    expect((await withAgent(request, run)).status).toBe(401);
    claims = { sub: "user", client_id: "client" };
    expect((await withAgent(request, run)).status).toBe(401);
    deleting = true;
    claims = { sub: "user", client_id: "client", linkeh_consent_id: "new" };
    expect((await withAgent(request, run)).status).toBe(401);
    deleting = false;
  });

  test("reads UTF-8 across chunks and enforces the byte limit", async () => {
    const encoded = new TextEncoder().encode('{"value":"😀"}');
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoded.slice(0, 12));
        controller.enqueue(encoded.slice(12));
        controller.close();
      },
    });
    expect(
      await readJsonBody(new Request("https://app.example", { method: "POST", body: stream })),
    ).toEqual({ ok: true, value: { value: "😀" } });
    expect(
      await readJsonBody(new Request("https://app.example", { method: "POST", body: " " })),
    ).toEqual({ ok: true, value: {} });
    expect(
      await readJsonBody(new Request("https://app.example", { method: "POST", body: "{" })),
    ).toEqual({ ok: false });
    const exact = `"${"a".repeat(32_766)}"`;
    expect(
      (await readJsonBody(new Request("https://app.example", { method: "POST", body: exact }))).ok,
    ).toBe(true);
    expect(
      (
        await readJsonBody(
          new Request("https://app.example", { method: "POST", body: `"${"é".repeat(16_384)}"` }),
        )
      ).ok,
    ).toBe(false);
  });

  test("cancels the stream as soon as the limit is exceeded", async () => {
    let cancelled = false;
    let pulls = 0;
    const stream = new ReadableStream<Uint8Array>(
      {
        pull(controller) {
          pulls++;
          controller.enqueue(new Uint8Array(32_769));
        },
        cancel() {
          cancelled = true;
        },
      },
      { highWaterMark: 0 },
    );
    expect(
      await readJsonBody(new Request("https://app.example", { method: "POST", body: stream })),
    ).toEqual({ ok: false });
    expect(cancelled).toBe(true);
    expect(pulls).toBe(1);
  });
});
