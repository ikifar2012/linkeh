"use client";

import Link from "next/link";
import { useState } from "react";
import { saveLinkehAddress } from "./actions";

export function LinkehAddress({
  username,
  publishedUsername,
  revision,
  baseDomain,
}: {
  username: string;
  publishedUsername: string | null;
  revision: number;
  baseDomain: string;
}) {
  const [name, setName] = useState(username);
  const [savedName, setSavedName] = useState(username);
  const [savedRevision, setSavedRevision] = useState(revision);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  return (
    <section className="mt-6 rounded-xl border border-line bg-surface p-5 sm:p-6">
      <h2 className="text-sm font-semibold">Linkeh subdomain</h2>
      <p className="mt-1 text-sm leading-6 text-muted">
        Your included address. Changes go live the next time you publish your page.
      </p>
      {publishedUsername && (
        <p className="mt-4 break-all text-xs text-muted">
          Live address: {publishedUsername}.{baseDomain}
        </p>
      )}
      <form
        className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-start"
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          setError("");
          setNotice("");
          try {
            const result = await saveLinkehAddress(name, savedRevision);
            if (!result.ok) {
              setError(result.error);
              return;
            }
            setName(result.username);
            setSavedName(result.username);
            setSavedRevision(result.revision);
            setNotice("Address saved to your draft. Publish your page to make it live.");
          } catch {
            setError("Couldn’t save your address. Please try again.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="flex min-w-0 flex-1 items-center rounded-lg border border-line bg-canvas focus-within:border-ink">
          <label htmlFor="domain-username" className="sr-only">
            Linkeh subdomain
          </label>
          <input
            id="domain-username"
            required
            minLength={3}
            maxLength={30}
            pattern="[a-z0-9]([a-z0-9-]*[a-z0-9])?"
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            data-lpignore="true"
            spellCheck={false}
            value={name}
            onChange={(event) =>
              setName(event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))
            }
            className="min-h-11 min-w-0 flex-1 rounded-l-lg bg-transparent px-3 text-base outline-none"
          />
          <span className="shrink-0 pr-3 text-sm text-muted">.{baseDomain}</span>
        </div>
        <button
          disabled={busy || name === savedName}
          className="min-h-11 shrink-0 rounded-lg bg-accent px-4 text-sm font-medium text-accent-contrast disabled:opacity-50"
        >
          {busy ? "Saving…" : "Save address"}
        </button>
      </form>
      <p className="mt-3 text-xs leading-5 text-muted">
        Changing a published address stops the old subdomain from working. Availability is checked
        again when you publish.
      </p>
      {error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="mt-3 text-sm text-success">
          {notice}
        </p>
      )}
      {savedName !== publishedUsername && (
        <Link
          href="/dashboard/profile"
          className="mt-4 inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4"
        >
          Review and publish page
        </Link>
      )}
    </section>
  );
}
