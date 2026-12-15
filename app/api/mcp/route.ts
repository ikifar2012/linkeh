import { outputSchema } from "@/lib/server/agents/contracts";
import type { AgentIdentity } from "@/lib/server/agents/tokens";
import { agentJson, readJsonBody, withAgentIdentity } from "@/lib/server/agents/http";
import { agentTools, runAgentTool, toolJsonSchema } from "@/lib/server/agents/tools";

export const dynamic = "force-dynamic";

const PROTOCOLS = ["2025-06-18", "2025-03-26", "2024-11-05"];

type RpcRequest = {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
};

const rpcError = (id: RpcRequest["id"], code: number, message: string) => ({
  jsonrpc: "2.0",
  id: id ?? null,
  error: { code, message },
});

async function handle(identity: AgentIdentity, message: RpcRequest) {
  const { id, method, params } = message;
  if (id === undefined) return null;
  const ok = (result: unknown) => ({ jsonrpc: "2.0", id, result });
  switch (method) {
    case "initialize": {
      const requested = typeof params?.protocolVersion === "string" ? params.protocolVersion : "";
      return ok({
        protocolVersion: PROTOCOLS.includes(requested) ? requested : PROTOCOLS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "linkeh", title: "Linkeh", version: "1.0.0" },
        instructions: identity.readOnly
          ? "This token can only read Linkeh data."
          : "Add links to a user's Linkeh link page and create short links. Changes publish automatically on published pages.",
      });
    }
    case "ping":
      return ok({});
    case "tools/list":
      return ok({
        tools: agentTools
          .filter((tool) => identity.readOnly !== true || tool.readOnly)
          .map((tool) => ({
            name: tool.name,
            title: tool.title,
            description: tool.description,
            inputSchema: toolJsonSchema(tool),
            outputSchema: outputSchema(tool.name),
            annotations: {
              readOnlyHint: tool.readOnly,
              destructiveHint: !tool.readOnly,
              openWorldHint: false,
            },
          })),
      });
    case "tools/call": {
      if (typeof params?.name !== "string") return rpcError(id, -32602, "Missing tool name.");
      const result = await runAgentTool(identity, params.name, params.arguments);
      if (!result.ok && result.status === 404 && result.error.startsWith("Unknown tool"))
        return rpcError(id, -32602, result.error);
      return ok({
        content: [
          {
            type: "text",
            text: JSON.stringify(result.ok ? result.data : { error: result.error }, null, 2),
          },
        ],
        ...(result.ok ? { structuredContent: result.data } : { isError: true }),
      });
    }
    default:
      return rpcError(id, -32601, `Method not found: ${method}`);
  }
}

export function POST(request: Request) {
  return withAgentIdentity(request, (identity) => respond(request, identity));
}

async function respond(request: Request, identity: AgentIdentity) {
  const body = await readJsonBody(request);
  if (!body.ok) return agentJson(rpcError(null, -32700, "Parse error"), 400);
  const messages = Array.isArray(body.value) ? body.value : [body.value];
  const replies = [];
  for (const raw of messages) {
    if (!raw || typeof raw !== "object" || (raw as RpcRequest).jsonrpc !== "2.0") {
      replies.push(rpcError(null, -32600, "Invalid Request"));
      continue;
    }
    try {
      const reply = await handle(identity, raw as RpcRequest);
      if (reply) replies.push(reply);
    } catch (error) {
      console.error("Agent RPC request failed", error);
      const { id } = raw as RpcRequest;
      if (id !== undefined) replies.push(rpcError(id, -32603, "Internal error"));
    }
  }
  if (!replies.length)
    return new Response(null, { status: 202, headers: { "Cache-Control": "no-store" } });
  return agentJson(Array.isArray(body.value) ? replies : replies[0]);
}

export function GET() {
  return new Response("This MCP server uses POST (Streamable HTTP).", {
    status: 405,
    headers: { Allow: "POST" },
  });
}
