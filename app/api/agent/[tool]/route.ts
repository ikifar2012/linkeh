import { agentJson, readJsonBody, requireAgent } from "@/lib/server/agents/http";
import { findAgentTool, runAgentTool } from "@/lib/server/agents/tools";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ tool: string }> };

async function respond(request: Request, name: string, input: unknown) {
  const identity = await requireAgent(request);
  if (identity instanceof Response) return identity;
  const result = await runAgentTool(identity, name, input);
  return result.ok ? agentJson(result.data) : agentJson({ error: result.error }, result.status);
}

export async function GET(request: Request, { params }: Context) {
  const { tool } = await params;
  const definition = findAgentTool(tool);
  if (!definition) return agentJson({ error: `Unknown tool "${tool}".` }, 404);
  if (definition.method !== "GET")
    return agentJson({ error: "Use POST for this tool." }, 405, { Allow: "POST" });
  return respond(request, tool, Object.fromEntries(new URL(request.url).searchParams));
}

export async function POST(request: Request, { params }: Context) {
  const { tool } = await params;
  const body = await readJsonBody(request);
  if (!body.ok) return agentJson({ error: "Send a JSON object under 32 KB." }, 400);
  return respond(request, tool, body.value);
}
