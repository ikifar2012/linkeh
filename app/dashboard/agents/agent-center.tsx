"use client";

import { useEffect, useState } from "react";
import { CheckIcon } from "@/components/ui/check";
import { CopyIcon } from "@/components/ui/copy";
import { BotMessageSquareIcon } from "@/components/ui/bot-message-square";
import { Button as AgentButton } from "@ui-sdk/react/button";
import { buttonVariants, Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  createAgentToken,
  loadAgentTokens,
  loadConnections,
  revokeAgentConnection,
  revokeAgentToken,
} from "./actions";

type Token = {
  id: string;
  name: string;
  prefix: string;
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
      <AgentButton
        type="button"
        className={buttonVariants("secondary")}
        onClick={copy}
        disabled={!value}
      >
        {state === "copied" ? (
          <CheckIcon size={16} className="shrink-0" aria-hidden="true" />
        ) : (
          <CopyIcon size={16} className="shrink-0" aria-hidden="true" />
        )}
        {label}
      </AgentButton>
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

export function AgentCenter() {
  const [tokens, setTokens] = useState<Token[]>([]);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [name, setName] = useState("");
  const [fresh, setFresh] = useState("");
  const [freshId, setFreshId] = useState("");
  const [connectionError, setConnectionError] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [origin, setOrigin] = useState("");
  useEffect(() => {
    setOrigin(window.location.origin);
    void loadConnections().then(setConnections, () =>
      setConnectionError("Couldn’t load connected apps. Refresh the page to try again."),
    );
    void loadAgentTokens()
      .then(setTokens)
      .catch(() => setError("Couldn’t load your tokens."));
  }, []);
  async function disconnect(id: string) {
    setBusy(true);
    try {
      await revokeAgentConnection(id);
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
    setError("");
    setFresh("");
    setFreshId("");
    try {
      const result = await createAgentToken(name);
      if (!result.ok) setError(result.error);
      else {
        setFresh(result.token);
        setFreshId(result.id);
        setName("");
        setTokens(await loadAgentTokens());
      }
    } catch {
      setError("Couldn’t create the token. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  async function revoke(id: string) {
    setBusy(true);
    setError("");
    try {
      await revokeAgentToken(id);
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
        linkeh: { url: mcpUrl, headers: { Authorization: `Bearer ${fresh || "YOUR_TOKEN"}` } },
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
- Use list_tabs and create_tab for tabs. Use add_link and remove_link for page links; add_link accepts an optional promoCode to show a copy-first dialog before visitors continue to the destination. Use create_short_link and update_short_link for short links.
- Use import_linktree only for a public Linktree profile. For a damaged draft, check get_profile_recovery_status before restore_published_draft.
- Use get_subscription_status before paid features. For domains, show me the DNS records from add_custom_domain, and don't say the domain is connected until its status is active. Only remove a domain when I ask.
- Use get_analytics for metrics and export_analytics when I ask for a CSV or PDF report.
- Changes to an already published page publish by default. Set publish:false when I ask to keep changes as a draft.
- Report a change only after its tool call succeeds, and explain any setup steps I still need to do.`;
  const restInstructions = `Use the Linkeh REST API.

Base URL: ${origin ? `${origin}/api/agent` : "/api/agent"}
OpenAPI: ${origin ? `${origin}/api/agent/openapi.json` : "/api/agent/openapi.json"}
Authorization: Bearer <LINKeh_API_TOKEN>

Use GET for read-only tools and POST with a JSON body for changes. Store the token in the client's secret configuration; never put it in shared prompts or source control.`;
  return (
    <section
      className="mt-8 rounded-2xl border border-line bg-surface p-5 sm:p-6"
      aria-labelledby="agent-tokens-heading"
    >
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-surface-raised text-ink">
          <BotMessageSquareIcon size={19} aria-hidden="true" />
        </span>
        <h2 id="agent-tokens-heading" className="font-medium">
          Connect agents and manage access
        </h2>
      </div>
      <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
        Let an AI agent manage your page for you, so you never have to edit links by hand.
      </p>
      <p className="mt-4 max-w-xl text-sm leading-6 text-muted-foreground">
        <strong className="font-medium text-ink">Chat apps (Claude, ChatGPT):</strong> add the MCP
        URL below as a custom connector and approve the sign-in. No token needed. ChatGPT only
        allows custom connectors on some plans.
      </p>
      <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
        <strong className="font-medium text-ink">Meta Muse:</strong> ask Muse to build a connector
        for the MCP URL below and paste a token below when it asks for a bearer token.
      </p>
      <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
        <strong className="font-medium text-ink">Coding agents and scripts:</strong>
      </p>
      <ol className="mt-1 grid max-w-xl list-decimal gap-1.5 pl-5 text-sm leading-6 text-muted-foreground">
        <li>Create a token below and copy it. It is shown only once.</li>
        <li>
          Add the server below to an MCP client that supports custom headers (Claude Code, Cursor,
          VS Code, Codex), or call the REST API.
        </li>
        <li>
          Ask in plain language, for example: “Add https://example.com to my Linkeh page as ‘My
          site’” or “Make a short link called summer that points to https://example.com/sale”.
        </li>
      </ol>
      <div className="mt-4 max-w-xl rounded-lg border border-line p-3">
        <p className="text-sm font-medium">MCP server</p>
        <code className="mt-1 block break-all text-sm">{mcpUrl}</code>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <CopyButton value={mcpUrl} label="Copy URL" />
          <CopyButton value={config} label="Copy config" />
        </div>
        <p className="mt-2 text-xs leading-5 text-muted-foreground">
          The config uses the token you just created, or a placeholder until you create one. Agents
          without MCP can use the{" "}
          <a className="underline" href="/api/agent/openapi.json">
            REST API
          </a>{" "}
          with the same token.
        </p>
      </div>
      <div className="mt-6 grid gap-4 xl:grid-cols-3">
        {[
          {
            title: "MCP connection setup",
            value: mcpInstructions,
            label: "Copy MCP setup instructions",
          },
          {
            title: "Instructions for your agent",
            value: agentInstructions,
            label: "Copy agent instructions",
          },
          { title: "REST API setup", value: restInstructions, label: "Copy REST API instructions" },
        ].map((item) => (
          <section
            key={item.title}
            className="flex min-w-0 flex-col rounded-xl border border-line p-4"
          >
            <h3 className="text-sm font-medium">{item.title}</h3>
            <pre className="mt-3 max-h-44 flex-1 overflow-auto overscroll-contain whitespace-pre-wrap [overflow-wrap:anywhere] rounded-lg bg-surface-raised p-3 text-xs leading-5 text-muted-foreground">
              {item.value}
            </pre>
            <div className="mt-3">
              <CopyButton value={item.value} label={item.label} />
            </div>
          </section>
        ))}
      </div>
      <p className="mt-4 max-w-xl text-xs leading-5 text-muted-foreground">
        Agents can manage profile content, tabs, short links, custom domains, and analytics, and
        check subscription status. Short links, domains, and analytics require eligible paid access.
        Changes to a published page can publish any other unpublished edits. Each token has full
        access to your pages and is limited to 60 requests a minute, so treat it like a password and
        revoke it if it leaks.
      </p>
      <form className="mt-4 flex max-w-md flex-wrap gap-3" onSubmit={create}>
        <label className="sr-only" htmlFor="agent-token-name">
          Token name
        </label>
        <Input
          id="agent-token-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={60}
          placeholder="Token name, e.g. Claude"
          className="min-w-0 flex-1"
        />
        <Button type="submit" disabled={busy || !name.trim()}>
          Create token
        </Button>
      </form>
      {fresh && (
        <div role="status" className="mt-4 rounded-lg border border-line p-3 text-sm">
          <p className="font-medium">Copy your token now. It won’t be shown again.</p>
          <code className="mt-2 block break-all select-all">{fresh}</code>
          <div className="mt-2">
            <CopyButton value={fresh} label="Copy token" />
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-4 text-sm text-danger">
          {error}
        </p>
      )}
      {connectionError && (
        <p role="alert" className="mt-4 text-sm text-danger">
          {connectionError}
        </p>
      )}
      {connections.length > 0 && (
        <div className="mt-6 max-w-xl">
          <h3 className="text-sm font-medium">Connected apps</h3>
          <ul className="mt-2 grid gap-2">
            {connections.map((connection) => (
              <li
                key={connection.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line p-3"
              >
                <span className="min-w-0 text-sm">
                  {connection.name}{" "}
                  <span className="text-xs text-muted-foreground">
                    · connected {formatDate(connection.createdAt)}
                  </span>
                </span>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => void disconnect(connection.id)}
                  aria-label={`Disconnect ${connection.name}`}
                >
                  Disconnect
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {tokens.length > 0 && (
        <ul className="mt-4 grid gap-2">
          {tokens.map((token) => (
            <li
              key={token.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line p-3"
            >
              <span className="min-w-0 text-sm">
                {token.name}{" "}
                <span className="text-xs text-muted-foreground">
                  · {token.prefix}… · created {formatDate(token.createdAt)} ·{" "}
                  {token.lastUsedAt ? `last used ${formatDate(token.lastUsedAt)}` : "never used"}
                </span>
              </span>
              <Button
                type="button"
                variant="secondary"
                disabled={busy}
                onClick={() => void revoke(token.id)}
                aria-label={`Revoke ${token.name}`}
              >
                Revoke
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
