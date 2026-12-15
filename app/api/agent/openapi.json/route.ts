import { env } from "cloudflare:workers";
import { agentTools, toolJsonSchema } from "@/lib/server/agents/tools";

export const dynamic = "force-dynamic";

export function GET() {
  const paths: Record<string, unknown> = {};
  for (const tool of agentTools) {
    const schema = toolJsonSchema(tool);
    const responses = {
      "200": {
        description: "Success",
        content: { "application/json": { schema: { type: "object" } } },
      },
      "400": { description: "Invalid input" },
      "401": { description: "Missing or invalid token" },
    };
    const operation =
      tool.method === "GET"
        ? {
            operationId: tool.name,
            summary: tool.title,
            description: tool.description,
            parameters: Object.entries((schema.properties ?? {}) as Record<string, object>).map(
              ([name, value]) => ({
                name,
                in: "query",
                required: Array.isArray(schema.required) && schema.required.includes(name),
                schema: value,
              }),
            ),
            responses,
          }
        : {
            operationId: tool.name,
            summary: tool.title,
            description: tool.description,
            requestBody: { required: true, content: { "application/json": { schema } } },
            responses,
          };
    paths[`/api/agent/${tool.name}`] = { [tool.method.toLowerCase()]: operation };
  }
  return Response.json(
    {
      openapi: "3.1.0",
      info: {
        title: "Linkeh agent API",
        version: "1.0.0",
        description:
          "Manage Linkeh pages, profile content, links, tabs, custom domains, analytics, and subscription status. Create a token in Dashboard → Agents.",
      },
      servers: [{ url: env.APP_URL.replace(/\/$/, "") }],
      security: [{ bearer: [] }],
      components: { securitySchemes: { bearer: { type: "http", scheme: "bearer" } } },
      paths,
    },
    { headers: { "Cache-Control": "public, max-age=300" } },
  );
}
