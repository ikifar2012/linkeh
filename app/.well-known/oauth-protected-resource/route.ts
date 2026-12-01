import { auth } from "@/lib/server/auth";

// The MCP plugin serves its own RFC 9728 metadata; Next only has to route to it.
export const GET = (request: Request) => auth.handler(request);
export const OPTIONS = GET;
