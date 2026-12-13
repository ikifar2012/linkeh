import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/server/auth";
import { env } from "cloudflare:workers";
import { listConnections } from "@/lib/server/agents/connections";
import { listApiTokens } from "@/lib/server/agents/tokens";
import { AgentCenter } from "./agent-center";

export default async function AgentsPage() {
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session) redirect("/login?next=/dashboard/agents");
  const [apps, tokens] = await Promise.all([
    listConnections(requestHeaders).catch(() => null),
    listApiTokens(requestHeaders).catch(() => null),
  ]);
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">AI agents</h1>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        Connect a tool to your pages or manage its access.
      </p>
      <AgentCenter initialApps={apps} initialTokens={tokens} origin={new URL(env.APP_URL).origin} />
    </main>
  );
}
