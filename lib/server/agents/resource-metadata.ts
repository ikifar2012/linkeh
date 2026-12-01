import { MCP_RESOURCE, MCP_SCOPE, AUTH_ISSUER } from "@/lib/server/auth";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Cache-Control": "public, max-age=300",
};

/** RFC 9728 protected resource metadata for the MCP endpoint. */
export function protectedResourceMetadata() {
  return Response.json(
    {
      resource: MCP_RESOURCE,
      authorization_servers: [AUTH_ISSUER],
      scopes_supported: [MCP_SCOPE],
      bearer_methods_supported: ["header"],
      resource_name: "Linkeh",
    },
    { headers: CORS },
  );
}

export const resourceMetadataPreflight = () => new Response(null, { status: 204, headers: CORS });
