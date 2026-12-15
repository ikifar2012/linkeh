"use client";

import { useEffect, useState } from "react";
import { CheckIcon } from "@/components/ui/check";
import { CopyIcon } from "@/components/ui/copy";
import { BotMessageSquareIcon } from "@/components/ui/bot-message-square";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useDashboardSection } from "@/lib/client/use-dashboard-section";
import { Link2Icon } from "@/components/animated-icons/link-2";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  createAgentToken,
  loadAgentTokens,
  revokeAgentConnection,
  revokeAgentToken,
} from "./actions";

type Token = {
  id: string;
  name: string;
  prefix: string;
  expiresAt: number | null;
  readOnly: boolean;
  createdAt: number;
  lastUsedAt: number | null;
};
type Connection = { id: string; name: string; createdAt: number };
const formatDate = (value: number) =>
  new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeZone: "UTC" }).format(
    new Date(value),
  );

function CopyButton({ value, label }: { value: string; label: string }) {
  const [state, setState] = useState<"idle" | "copied" | "error">("idle");
  useEffect(() => {
    if (state !== "copied") return;
    const timer = window.setTimeout(() => setState("idle"), 1800);
    return () => window.clearTimeout(timer);
  }, [state]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setState("copied");
    } catch {
      setState("error");
    }
  }
  return (
    <>
      <Button
        type="button"
        variant="secondary"
        className="max-sm:w-full"
        onClick={copy}
        disabled={!value}
      >
        {state === "copied" ? (
          <CheckIcon size={16} className="shrink-0" aria-hidden="true" />
        ) : (
          <CopyIcon size={16} className="shrink-0" aria-hidden="true" />
        )}
        {state === "copied" ? "Copied" : label}
      </Button>
      <span role="status" className={state === "error" ? "text-sm text-danger" : "sr-only"}>
        {state === "copied"
          ? `${label.replace(/^Copy /, "")} copied to clipboard.`
          : state === "error"
            ? "Couldn’t copy. Select the displayed text and copy it manually."
            : ""}
      </span>
    </>
  );
}

const sections = ["apps", "tokens", "guides"] as const;
export function AgentCenter({
  initialApps,
  initialTokens,
  origin,
}: {
  initialApps: Connection[] | null;
  initialTokens: Token[] | null;
  origin: string;
}) {
  const [section, selectSection] = useDashboardSection(sections);
  const [tokens, setTokens] = useState(initialTokens ?? []);
  const [connections, setConnections] = useState(initialApps ?? []);
  const [confirm, setConfirm] = useState<{
    kind: "app" | "token";
    id: string;
    name: string;
  } | null>(null);
  const [notice, setNotice] = useState("");
  const [name, setName] = useState("");
  const [scope, setScope] = useState("read");
  const [lifetime, setLifetime] = useState("3600");
  const [fresh, setFresh] = useState("");
  const [freshId, setFreshId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function disconnect(id: string) {
    setBusy(true);
    setNotice("");
    setError("");
    try {
      await revokeAgentConnection(id);
      setNotice("App disconnected.");
      setConnections((current) => current.filter((connection) => connection.id !== id));
    } catch {
      setError("Couldn’t disconnect the app. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  async function create(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    setError("");
    setFresh("");
    setFreshId("");
    try {
      const result = await createAgentToken(name, scope, Number(lifetime));
      if (!result.ok) setError(result.error);
      else {
        setFresh(result.token);
        setFreshId(result.id);
        setName("");
        try {
          setTokens(await loadAgentTokens());
        } catch {
          setError("Token created. Copy it now, then reload to refresh the list.");
        }
      }
    } catch {
      setError("Couldn’t create the token. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  async function revoke(id: string) {
    setBusy(true);
    setNotice("");
    setError("");
    try {
      await revokeAgentToken(id);
      setNotice("Token revoked.");
      setTokens((current) => current.filter((token) => token.id !== id));
      if (id === freshId) {
        setFresh("");
        setFreshId("");
      }
    } catch {
      setError("Couldn’t revoke that token. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  const mcpUrl = origin ? `${origin}/api/mcp` : "/api/mcp";
  const config = JSON.stringify(
    {
      mcpServers: {
        linkeh: { url: mcpUrl, headers: { Authorization: `Bearer YOUR_TOKEN` } },
      },
    },
    null,
    2,
  );
  const mcpInstructions = `Connect an agent to my Linkeh account using the MCP server at ${mcpUrl}.

Use OAuth when the client supports Linkeh's connector sign-in. Otherwise, configure the server with an API token in the client's secret settings. Do not put a token in a prompt or share it with another service.`;
  const agentInstructions = `You can manage my Linkeh creator pages through the connected Linkeh MCP server.

- Start with list_pages. If I have multiple pages, ask which page I mean before changing anything.
- Use create_page when I ask for a new page. Use get_profile before update_profile and preserve content I did not ask you to change.
- Use list_tabs and create_tab for tabs. Use list_links, add_link and remove_link for page links. Use either unlockPost (full X, Instagram or TikTok post URL) or promoCode on add_link or set_link_gate. To remove just the gate, use set_link_gate with the link id and clear: true. Use create_short_link and update_short_link for short links.
- Use import_linktree only for a public Linktree profile. For a damaged draft, check get_profile_recovery_status before restore_published_draft.
- Use get_subscription_status before paid features. For domains, show me the DNS records from add_custom_domain, and don't say the domain is connected until its status is active. Only remove a domain when I ask.
- Use get_analytics for metrics and export_analytics when I ask for a CSV or PDF report.
- Changes to an already published page publish by default. Set publish:false when I ask to keep changes as a draft.
- Report a change only after its tool call succeeds, and explain any setup steps I still need to do.`;
  const restInstructions = `Use the Linkeh REST API.

Base URL: ${origin ? `${origin}/api/agent` : "/api/agent"}
Reference: ${origin}/api/agent/docs
OpenAPI: ${origin ? `${origin}/api/agent/openapi.json` : "/api/agent/openapi.json"}
Authorization: Bearer <LINKeh_API_TOKEN>

Follow the HTTP method listed in the API reference. Use a read-only token for queries and report exports. Store the token in the client's secret configuration; never put it in shared prompts or source control.`;
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 3500);
    return () => window.clearTimeout(timer);
  }, [notice]);
  const isToken = confirm?.kind === "token";
  return (
    <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(300px,0.65fr)]">
      <Tabs
        value={section}
        onValueChange={(value) => selectSection(String(value))}
        className="min-w-0"
      >
        <TabsList aria-label="Agent setup" className="!grid grid-cols-3">
          <TabsTrigger className="min-w-0 !px-1 max-sm:text-xs" value="apps">
            Chat apps
          </TabsTrigger>
          <TabsTrigger className="min-w-0 !px-1 max-sm:text-xs" value="tokens">
            API tokens
          </TabsTrigger>
          <TabsTrigger className="min-w-0 !px-1 max-sm:text-xs" value="guides">
            Guides
          </TabsTrigger>
        </TabsList>
        <TabsContent
          value="apps"
          className="mt-4 rounded-2xl border border-line bg-surface p-4 sm:p-6"
        >
          <div className="flex flex-wrap gap-2">
            {["Claude", "ChatGPT"].map((name) => (
              <span
                key={name}
                className="inline-flex items-center gap-2 rounded-xl border border-line bg-canvas px-3 py-2 text-sm font-medium"
              >
                <img
                  src={name === "Claude" ? "/brands/claude.svg" : "/brands/openai.svg"}
                  width="28"
                  height="28"
                  alt=""
                  className="rounded-lg bg-white p-1"
                />
                {name}
              </span>
            ))}
          </div>
          <h2 className="mt-5 text-xl font-semibold tracking-tight">Connect a chat app</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Use a custom connector with OAuth sign-in. You won’t need an API token.
          </p>
          <div className="my-5 rounded-xl border border-line bg-canvas p-3 sm:p-4">
            <p className="mb-2 text-xs font-medium text-muted-foreground">MCP server URL</p>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <code className="min-w-0 select-all break-all text-sm">{mcpUrl}</code>
              <CopyButton value={mcpUrl} label="Copy URL" />
            </div>
          </div>
          <ol className="grid gap-4 text-sm leading-6">
            {[
              "Open the connector settings in your chat app.",
              "Add a custom connector named Linkeh and paste the server URL.",
              "Sign in to Linkeh and approve the connection.",
            ].map((step, i) => (
              <li key={step} className="flex gap-3">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent/10 text-xs font-semibold text-accent">
                  {i + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>
          <p className="mt-5 border-t border-line pt-4 text-xs leading-5 text-muted-foreground">
            Some ChatGPT plans don’t support custom connectors. For scripts and coding tools, use
            the API tokens tab.
          </p>
        </TabsContent>
        <TabsContent
          value="tokens"
          className="mt-4 rounded-2xl border border-line bg-surface p-4 sm:p-6"
        >
          <h2 className="text-lg font-semibold">API tokens</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Read-only tokens can see all your pages, including drafts. Write access also allows
            publishing and deleting content. Keep it private. Each token allows 60 requests per
            minute.
          </p>
          {fresh ? (
            <div className="mt-4 grid gap-3 rounded-xl border border-accent/40 bg-canvas p-4">
              <p role="status" className="text-sm font-medium">
                Copy this token now. You won’t see it again.
              </p>
              <code className="select-all break-all text-sm">{fresh}</code>
              <div className="flex flex-wrap gap-2">
                <CopyButton value={fresh} label="Copy token" />
                <Button
                  variant="ghost"
                  onClick={() => {
                    setFresh("");
                    setFreshId("");
                  }}
                >
                  I’ve saved it
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={create} className="mt-5 grid gap-2">
              <div className="mb-2 grid gap-3 sm:grid-cols-2">
                <label className="grid gap-2 text-sm font-medium">
                  Access
                  <select
                    className="min-h-11 rounded-lg border border-line bg-canvas px-3"
                    value={scope}
                    onChange={(event) => setScope(event.target.value)}
                    disabled={busy}
                  >
                    <option value="read">Read only</option>
                    <option value="full">Read and write</option>
                  </select>
                </label>
                <label className="grid gap-2 text-sm font-medium">
                  Expires after
                  <select
                    className="min-h-11 rounded-lg border border-line bg-canvas px-3"
                    value={lifetime}
                    onChange={(event) => setLifetime(event.target.value)}
                    disabled={busy}
                  >
                    <option value="3600">1 hour</option>
                    <option value="86400">1 day</option>
                    <option value="2592000">30 days</option>
                    <option value="0">Never</option>
                  </select>
                </label>
              </div>
              <label htmlFor="agent-token-name" className="text-sm font-medium">
                Token name
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id="agent-token-name"
                  value={name}
                  disabled={busy}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={60}
                  required
                  placeholder="e.g. Studio laptop"
                />
                <Button type="submit" disabled={busy || !name.trim()}>
                  {busy ? "Working…" : "Create token"}
                </Button>
              </div>
            </form>
          )}
          <div className="mt-5 border-t border-line pt-4">
            <h3 className="font-medium">Connect your tool</h3>
            <p className="my-2 text-sm leading-6 text-muted-foreground">
              Replace YOUR_TOKEN in your client’s private configuration. The template contains no
              secret. For Meta Muse, use the MCP URL and its bearer token field.
            </p>
            <pre className="mb-3 break-all whitespace-pre-wrap rounded-xl bg-canvas p-3 text-xs leading-5">
              {config}
            </pre>
            <CopyButton value={config} label="Copy config template" />
          </div>
        </TabsContent>
        <TabsContent value="guides" className="mt-4 grid gap-3">
          {[
            ["MCP setup", mcpInstructions],
            ["Agent instructions", agentInstructions],
            ["REST API", restInstructions],
          ].map(([title, value]) => (
            <details
              key={title}
              className="group min-w-0 rounded-xl border border-line bg-surface px-4"
            >
              <summary className="cursor-pointer py-4 text-sm font-semibold">{title}</summary>
              <pre className="mb-4 whitespace-pre-wrap text-sm leading-6 text-muted-foreground [overflow-wrap:anywhere]">
                {value}
              </pre>
              <div className="mb-4">
                <CopyButton value={value} label={`Copy ${title}`} />
              </div>
            </details>
          ))}
          <div className="flex flex-wrap gap-x-5">
            <a
              href="/api/agent/docs"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-2 text-sm text-accent underline underline-offset-4"
            >
              <Link2Icon size={16} aria-hidden="true" />
              API reference
            </a>
            <a
              href="/api/agent/openapi.json"
              className="inline-flex min-h-11 items-center gap-2 text-sm text-accent underline underline-offset-4"
            >
              <Link2Icon size={16} aria-hidden="true" />
              OpenAPI specification
            </a>
          </div>
        </TabsContent>
      </Tabs>
      <aside className="min-w-0 rounded-2xl border border-line bg-surface p-4 sm:p-5">
        <h2 className="flex items-center gap-2 font-semibold">
          <BotMessageSquareIcon size={19} aria-hidden="true" />
          Account access
        </h2>
        <p className="mt-2 text-xs leading-5 text-muted-foreground">
          Applies to all your pages. Short links, custom domains and analytics require eligible paid
          access.
        </p>
        {(["app", "token"] as const).map((kind) => {
          const apps = kind === "app";
          const rows: Array<Connection | Token> = apps ? connections : tokens;
          const failed = apps ? !initialApps : !initialTokens;
          return (
            <section key={kind} className="mt-4 border-t border-line pt-4">
              <h3 className="flex items-center justify-between text-sm font-medium">
                {apps ? "Connected apps" : "API tokens"}
                {!failed && (
                  <span className="rounded-full bg-surface-raised px-2 py-0.5 text-xs tabular-nums">
                    {rows.length}
                  </span>
                )}
              </h3>
              {failed ? (
                <p role="alert" className="mt-2 text-sm text-danger">
                  Couldn’t load access.{" "}
                  <button className="underline" onClick={() => window.location.reload()}>
                    Reload
                  </button>
                </p>
              ) : !rows.length ? (
                <p className="mt-2 text-sm text-muted-foreground">
                  {apps ? "No apps connected yet." : "No tokens created yet."}
                </p>
              ) : null}
              <ul className="divide-y divide-line">
                {rows.map((row) => (
                  <li
                    key={row.id}
                    className="flex flex-wrap items-center justify-between gap-x-2 py-2"
                  >
                    <div className="min-w-0 flex-1 basis-32 text-sm [overflow-wrap:anywhere]">
                      <p className="font-medium">{row.name}</p>
                      <p className="mt-1 text-xs leading-5 text-muted-foreground">
                        {"prefix" in row ? (
                          <>
                            {row.readOnly ? "Read only" : "Read and write"} ·{" "}
                            {row.expiresAt
                              ? "Expires " +
                                new Date(row.expiresAt)
                                  .toISOString()
                                  .slice(0, 16)
                                  .replace("T", " ") +
                                " UTC"
                              : "No expiry"}
                            <br />
                            {row.prefix}… · Created {formatDate(row.createdAt)}
                            <br />
                            {row.lastUsedAt
                              ? `Last used ${formatDate(row.lastUsedAt)}`
                              : "Never used"}
                          </>
                        ) : (
                          `Connected ${formatDate(row.createdAt)}`
                        )}
                      </p>
                    </div>
                    <Button
                      variant="destructive-ghost"
                      className="!px-2 text-xs"
                      disabled={busy}
                      aria-label={`${apps ? "Disconnect" : "Revoke"} ${row.name}`}
                      onClick={() => setConfirm({ kind, id: row.id, name: row.name })}
                    >
                      {apps ? "Disconnect" : "Revoke"}
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </aside>
      {(error || notice) && (
        <p
          role={error ? "alert" : "status"}
          className={`fixed inset-x-4 bottom-6 z-40 mx-auto max-w-md rounded-xl border border-line bg-surface p-4 text-sm shadow-lg ${error ? "text-danger" : "text-success"}`}
        >
          {error || notice}
          <button
            className="ml-3 underline"
            onClick={() => {
              setNotice("");
              setError("");
            }}
          >
            Dismiss
          </button>
        </p>
      )}
      <ConfirmDialog
        open={!!confirm}
        onOpenChange={(open) => {
          if (!open) setConfirm(null);
        }}
        title={isToken ? "Revoke token?" : "Disconnect app?"}
        description={`${confirm?.name ?? "This tool"} will lose access to your pages. ${isToken ? "You’ll need a new token to reconnect." : "You can sign in again to reconnect."}`}
        actionLabel={isToken ? "Revoke token" : "Disconnect"}
        disabled={busy}
        onConfirm={() => {
          if (confirm) void (isToken ? revoke(confirm.id) : disconnect(confirm.id));
          setConfirm(null);
        }}
      />
    </div>
  );
}
