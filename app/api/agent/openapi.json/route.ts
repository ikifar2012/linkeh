import { env } from "cloudflare:workers";
import { agentTools, toolJsonSchema } from "@/lib/server/agents/tools";
import { contracts, outputSchema } from "@/lib/server/agents/contracts";

export const dynamic = "force-dynamic";

const errors = {
  400: "Invalid input. Check the fields in your request.",
  401: "Missing, expired or revoked token.",
  402: "An eligible subscription or trial is required.",
  403: "Access denied. Check token permissions and account status.",
  404: "The requested resource was not found.",
  405: "Use the HTTP method shown for this operation.",
  409: "The draft changed. Read its latest revision before retrying.",
  429: "Rate limit reached. Wait for the Retry-After interval.",
  500: "The operation could not be completed.",
};
const errorResponses = Object.fromEntries(
  Object.entries(errors).map(([status, description]) => [
    status,
    {
      description,
      ...(status === "429"
        ? {
            headers: {
              "Retry-After": { description: "Seconds to wait", schema: { type: "integer" } },
            },
          }
        : {}),
      content: {
        "application/json": {
          schema: {
            type: "object",
            required: ["error"],
            properties: { error: { type: "string" } },
          },
          example: { error: description },
        },
      },
    },
  ]),
);

export function GET() {
  const origin = env.APP_URL.replace(/\/$/, "");
  const paths: Record<string, unknown> = {};
  for (const tool of agentTools) {
    const schema = toolJsonSchema(tool);
    const { tag, example } = contracts[tool.name];
    const path = `/api/agent/${tool.name}`;
    const options =
      tool.method === "POST"
        ? { body: example }
        : Object.keys(example).length
          ? { params: { query: example } }
          : {};
    const operation = {
      "x-codeSamples": [
        {
          lang: "TypeScript",
          label: "TypeScript · openapi-fetch",
          source: `// bun add openapi-fetch
// bunx openapi-typescript ${origin}/api/agent/openapi.json -o linkeh.d.ts
import createClient from "openapi-fetch";
import type { paths } from "./linkeh";

const token = process.env.LINKEH_TOKEN;
if (!token) throw new Error("Set LINKEH_TOKEN first.");
const client = createClient<paths>({
  baseUrl: ${JSON.stringify(origin)},
  headers: { Authorization: "Bearer " + token },
});

const { data, error } = await client.${tool.method}("${path}", ${JSON.stringify(options, null, 2)});
if (error) throw new Error(error.error);
console.log(data);`,
        },
      ],
      operationId: tool.name,
      tags: [tag],
      summary: tool.title,
      description:
        tool.description +
        (tool.readOnly ? " Available with a read-only token." : " Requires read and write access."),
      responses: {
        "200": {
          description: "Success",
          content: { "application/json": { schema: outputSchema(tool.name) } },
        },
        ...errorResponses,
      },
      ...(tool.method === "GET"
        ? {
            parameters: Object.entries((schema.properties ?? {}) as Record<string, object>).map(
              ([name, value]) => ({
                name,
                in: "query",
                required: Array.isArray(schema.required) && schema.required.includes(name),
                schema: value,
                example: example[name],
              }),
            ),
          }
        : {
            requestBody: { required: true, content: { "application/json": { schema, example } } },
          }),
    };
    paths[path] = { [tool.method.toLowerCase()]: operation };
  }
  return Response.json(
    {
      openapi: "3.1.0",
      info: {
        title: "Linkeh API",
        version: "1.0.0",
        description:
          "Explore your pages, links, domains and analytics. Create a one-hour read-only token in [Agents](/dashboard/agents) to get started. Enter the token without the Bearer prefix. **Requests run on your live account.** Confirm writes carefully. Reload to clear your token. Examples use sample data.",
      },
      servers: [{ url: origin }],
      security: [{ bearer: [] }],
      components: {
        securitySchemes: {
          bearer: {
            type: "http",
            scheme: "bearer",
            description: "Paste the lnk_ token from Dashboard → Agents.",
          },
        },
      },
      paths,
    },
    { headers: { "Cache-Control": "public, max-age=300" } },
  );
}
