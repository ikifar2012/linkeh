"use client";
import { useState } from "react";
import Link from "next/link";
import { addCustomDomain, removeCustomDomain } from "./actions";

type Initial = Awaited<ReturnType<typeof import("./actions").listCustomDomains>>;
export default function DomainManager({ initial }: { initial: Initial }) {
  const [state, setState] = useState(initial);
  const [hostname, setHostname] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  async function add() {
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const result = await addCustomDomain(hostname);
      if (result.ok && state.ok) {
        setState({
          ...state,
          domains: [...state.domains, { ...result.domain, createdAt: Date.now(), verified: false }],
        });
        setHostname("");
        setNotice(`${result.domain.hostname} was added for assisted setup. It isn’t live yet.`);
      } else if (!result.ok) setError(result.error);
    } catch {
      setError("Couldn’t add your domain. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  async function remove(id: string) {
    if (!window.confirm("Remove this domain? It will stop serving your page.")) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await removeCustomDomain(id);
      if (result.ok && state.ok) {
        setState({ ...state, domains: state.domains.filter((domain) => domain.id !== id) });
        setNotice("Domain removed.");
      } else if (!result.ok) setError(result.error);
    } catch {
      setError("Couldn’t remove your domain. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <section className="mt-7 rounded-3xl border border-line bg-surface p-6">
        {!state.ok ? (
          <>
            {state.error.includes("Create a profile") ? (
              <>
                <h2 className="font-medium">Create your page first</h2>
                <p className="mt-2 text-sm text-muted">
                  Your Linkeh address is the first step toward connecting a domain.
                </p>
                <Link
                  href="/dashboard/profile"
                  className="mt-4 inline-block text-sm font-medium underline underline-offset-4"
                >
                  Create your page
                </Link>
              </>
            ) : (
              <>
                <h2 className="font-medium">Make your address your own</h2>
                <p className="mt-2 max-w-lg text-sm leading-6 text-muted">
                  Your Linkeh address is ready to use. Connect a domain you own with a paid plan;
                  setup is assisted.
                </p>
                <Link
                  href="/dashboard/billing"
                  className="mt-4 inline-block text-sm font-medium underline underline-offset-4"
                >
                  View your plan
                </Link>
              </>
            )}
          </>
        ) : (
          <>
            {state.canAdd ? (
              <>
                <h2 className="font-medium">Connect a domain</h2>
                <p className="mt-2 text-sm leading-6 text-muted">
                  Setup is assisted: Linkeh must verify your domain and configure routing before it
                  can serve your page. Adding it here doesn’t activate it automatically.
                </p>
                <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                  <input
                    className="editor-input"
                    inputMode="url"
                    autoCapitalize="none"
                    autoCorrect="off"
                    autoComplete="off"
                    spellCheck={false}
                    value={hostname}
                    onChange={(e) => setHostname(e.target.value)}
                    placeholder="yourname.com"
                    aria-label="Custom domain hostname"
                  />
                  <button
                    disabled={busy || !hostname || state.domains.length > 0}
                    onClick={() => void add()}
                    className="shrink-0 rounded-full bg-accent px-5 py-3 text-sm text-accent-contrast disabled:opacity-50"
                  >
                    Add domain
                  </button>
                </div>
                {state.domains.length > 0 && (
                  <p className="mt-2 text-xs text-muted">
                    Remove your current domain before adding another.
                  </p>
                )}
              </>
            ) : (
              <>
                <h2 className="font-medium">Make your address your own</h2>
                <p className="mt-2 max-w-lg text-sm leading-6 text-muted">
                  Connect a domain you own with a paid plan. Setup is assisted and requires
                  verification before the domain can go live.
                </p>
                <Link
                  href="/dashboard/billing"
                  className="mt-4 inline-block text-sm font-medium underline underline-offset-4"
                >
                  View your plan
                </Link>
              </>
            )}
            {state.domains.length > 0 && (
              <div className="mt-6 space-y-3">
                {state.domains.map((domain) => (
                  <article key={domain.id} className="rounded-2xl border border-line p-4">
                    <div className="flex items-center justify-between">
                      <strong className="text-sm">{domain.hostname}</strong>
                      <button
                        disabled={busy}
                        onClick={() => void remove(domain.id)}
                        className="text-xs text-danger"
                      >
                        Remove
                      </button>
                    </div>
                    <p className="mt-2 text-xs text-muted">
                      Status:{" "}
                      {domain.status === "active" && !domain.verified
                        ? "awaiting verification"
                        : domain.status === "active" && !state.canAdd
                          ? "inactive — paid plan required"
                          : domain.status === "active" && !state.profileActive
                            ? "inactive — profile unavailable"
                            : domain.status}
                      .
                    </p>
                    {domain.status === "pending" && (
                      <p className="mt-1 break-words text-xs leading-5 text-muted">
                        Add a TXT record at <code>_linkeh-verification.{domain.hostname}</code> with
                        the value <code>{domain.verificationTxt}</code>. Linkeh must verify and
                        activate it before it goes live.
                      </p>
                    )}
                    {!state.canAdd && (
                      <p className="mt-2 text-xs text-muted">
                        An active paid plan is required for this domain to serve your page.
                      </p>
                    )}
                  </article>
                ))}
              </div>
            )}
          </>
        )}
        {notice && (
          <p role="status" className="mt-4 rounded-xl bg-success/10 p-3 text-sm text-success">
            {notice}
          </p>
        )}
        {error && (
          <p role="alert" className="mt-4 rounded-xl bg-danger/10 p-3 text-sm text-danger">
            {error}
          </p>
        )}
      </section>
    </>
  );
}
