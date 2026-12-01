import { describe, expect, mock, test } from "bun:test";

const calls: string[] = [];
mock.module("@/lib/server/agents/http", () => ({
  agentJson: (value: unknown, status = 200, headers = {}) =>
    Response.json(value, { status, headers }),
  requireAgent: async () => "user",
  withAgent: async (_request: Request, run: (userId: string) => Promise<Response>) => run("user"),
  readJsonBody: async (request: Request) => ({ ok: true, value: await request.json() }),
}));
mock.module("@/lib/server/agents/tools", () => ({
  agentTools: [],
  toolJsonSchema: () => ({}),
  findAgentTool: (name: string) => (name === "add_link" ? { readOnly: false } : undefined),
  runAgentTool: async (_user: string, name: string) => {
    calls.push(name);
    if (name === "list_links") throw new Error("Database unavailable");
    return { ok: true, data: { id: "saved-link" } };
  },
}));
const { POST } = await import("@/app/api/mcp/route");
const { GET } = await import("@/app/api/agent/[tool]/route");

describe("agent transports", () => {
  test("retains saved mutation replies when a later batch request throws", async () => {
    const response = await POST(
      new Request("https://app.example/api/mcp", {
        method: "POST",
        body: JSON.stringify([
          { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "add_link" } },
          { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "list_links" } },
          { jsonrpc: "2.0", id: 3, method: "ping" },
        ]),
      }),
    );
    expect(await response.json()).toMatchObject([
      { id: 1, result: { structuredContent: { id: "saved-link" } } },
      { id: 2, error: { code: -32603 } },
      { id: 3, result: {} },
    ]);
    expect(calls).toEqual(["add_link", "list_links"]);
  });

  test("distinguishes unknown tools from registered POST tools", async () => {
    const request = new Request("https://app.example/api/agent/unknown");
    expect((await GET(request, { params: Promise.resolve({ tool: "unknown" }) })).status).toBe(404);
    const response = await GET(request, { params: Promise.resolve({ tool: "add_link" }) });
    expect(response.status).toBe(405);
    expect(response.headers.get("Allow")).toBe("POST");
  });
});
