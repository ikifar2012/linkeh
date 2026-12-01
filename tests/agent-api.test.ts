import { describe, expect, mock, test } from "bun:test";

const calls: unknown[] = [];
mock.module("@/lib/server/agents/operations", () => ({
  listPages: async () => ({ ok: true, data: {} }),
  listLinks: async () => ({ ok: true, data: {} }),
  listShortLinks: async () => ({ ok: true, data: {} }),
  removeLink: async () => ({ ok: true, data: {} }),
  createShortLink: async () => ({ ok: true, data: {} }),
  addLink: async (_user: string, input: unknown) => {
    calls.push(input);
    return { ok: true, data: { id: "agent-1" } };
  },
}));

const { agentTools, runAgentTool, toolJsonSchema } = await import("@/lib/server/agents/tools");

describe("agent tools", () => {
  test("exposes link and short-link tools with JSON schemas", () => {
    expect(agentTools.map((tool) => tool.name)).toEqual(
      expect.arrayContaining(["add_link", "create_short_link"]),
    );
    const add = agentTools.find((tool) => tool.name === "add_link")!;
    expect(toolJsonSchema(add).required).toEqual(["title", "url"]);
  });

  test("rejects unknown tools, missing fields, and unexpected properties", async () => {
    expect(await runAgentTool("u", "nope", {})).toMatchObject({ ok: false, status: 404 });
    expect(await runAgentTool("u", "add_link", { title: "Hi" })).toMatchObject({
      ok: false,
      status: 400,
    });
    expect(
      await runAgentTool("u", "add_link", { title: "Hi", url: "https://a.example", extra: 1 }),
    ).toMatchObject({ ok: false, status: 400 });
    expect(calls).toHaveLength(0);
  });

  test("passes validated input to the operation", async () => {
    const result = await runAgentTool("u", "add_link", { title: " Hi ", url: "https://a.example" });
    expect(result).toEqual({ ok: true, data: { id: "agent-1" } });
    expect(calls[0]).toMatchObject({ title: "Hi", url: "https://a.example" });
  });
});
