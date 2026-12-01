"use client";

import { useEffect, useState } from "react";
import Bot from "lucide-react/icons/bot";
import Copy from "lucide-react/icons/copy";
import Check from "lucide-react/icons/check";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  createAgentToken,
  loadAgentTokens,
  loadConnections,
  revokeAgentConnection,
  revokeAgentToken,
} from "./agent-actions";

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
      <Button type="button" variant="secondary" onClick={() => void copy()} disabled={!value}>
        {state === "copied" ? (
          <Check size={16} aria-hidden="true" />
        ) : (
          <Copy size={16} aria-hidden="true" />
        )}
        {state === "copied" ? "Copied" : label}
      </Button>
      <span role="status" className={state === "error" ? "text-sm text-danger" : "sr-only"}>
        {state === "error" ? "Couldn’t copy. Select the text to copy it." : ""}
      </span>
    </>
  );
}

export function AgentTokens() {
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
  return (
    <section
      className="mt-10 rounded-2xl border border-line bg-surface p-5 sm:p-6"
      aria-labelledby="agent-tokens-heading"
    >
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-surface-raised text-ink">
          <Bot size={19} aria-hidden="true" />
        </span>
        <h2 id="agent-tokens-heading" className="font-medium">
          AI agents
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
