"use client";

import { useEffect, useState } from "react";
import Bot from "lucide-react/icons/bot";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createAgentToken, loadAgentTokens, revokeAgentToken } from "./agent-actions";

type Token = {
  id: string;
  name: string;
  prefix: string;
  createdAt: number;
  lastUsedAt: number | null;
};
const formatDate = (value: number) =>
  new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeZone: "UTC" }).format(
    new Date(value),
  );

export function AgentTokens() {
  const [tokens, setTokens] = useState<Token[]>([]);
  const [name, setName] = useState("");
  const [fresh, setFresh] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [origin, setOrigin] = useState("");
  useEffect(() => {
    setOrigin(window.location.origin);
    void loadAgentTokens()
      .then(setTokens)
      .catch(() => setError("Couldn’t load your tokens."));
  }, []);
  async function create(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setFresh("");
    try {
      const result = await createAgentToken(name);
      if (!result.ok) setError(result.error);
      else {
        setFresh(result.token);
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
    } catch {
      setError("Couldn’t revoke that token. Please try again.");
    } finally {
      setBusy(false);
    }
  }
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
        Give an AI agent a token and it can add links to your page and create short links for you.
        Connect MCP clients to <code className="break-all">{origin}/api/mcp</code>, or read the{" "}
        <a className="underline" href="/api/agent/openapi.json">
          OpenAPI description
        </a>
        . Tokens can change your page, so treat them like passwords.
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
        </div>
      )}
      {error && (
        <p role="alert" className="mt-4 text-sm text-red-600">
          {error}
        </p>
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
