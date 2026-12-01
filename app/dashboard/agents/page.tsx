import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/server/auth";
import { AgentCenter } from "./agent-center";

export default async function AgentsPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login?next=/dashboard/agents");
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <header className="border-b border-line pb-6">
        <p className="text-sm text-muted-foreground">Creator studio</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-[-.04em]">AI agents</h1>
        <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
          Connect an agent to your Linkeh page and give it clear instructions for the work you want
          done.
        </p>
      </header>
      <AgentCenter />
    </main>
  );
}
