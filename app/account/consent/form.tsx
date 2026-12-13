"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/client/auth";

export default function ConsentForm({
  clientName,
  host,
  permissions,
}: {
  clientName: string;
  host: string;
  permissions: string[];
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function decide(accept: boolean) {
    setBusy(true);
    setError("");
    try {
      const result = await authClient.oauth2.consent({ accept });
      const data = result.data as { redirect?: boolean; url?: string } | null;
      if (data?.redirect && data.url) {
        window.location.assign(data.url);
        return;
      }
      setError(result.error?.message ?? "Couldn’t complete the request. Please try again.");
    } catch {
      setError("Couldn’t complete the request. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-[100svh] place-items-center bg-canvas px-4 py-6 sm:py-10 text-ink">
      <div className="w-full min-w-0 max-w-md rounded-2xl border border-line bg-surface p-5 [overflow-wrap:anywhere] sm:p-8">
        <h1 className="text-2xl font-semibold tracking-[-.04em]">Connect {clientName}?</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          This app wants to act on your Linkeh account. Linkeh has not verified its identity. It
          will return you to <strong className="text-ink">{host}</strong>. Only continue if you
          started this connection.
        </p>
        <ul className="mt-5 grid gap-2 border-t border-line pt-5 text-sm">
          {permissions.map((permission) => (
            <li key={permission}>• {permission}</li>
          ))}
        </ul>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={() => void decide(false)}
          >
            Deny
          </Button>
          <Button type="button" disabled={busy} onClick={() => void decide(true)}>
            Allow
          </Button>
        </div>
        {error && (
          <p role="alert" className="mt-4 text-sm text-danger">
            {error}
          </p>
        )}
      </div>
    </main>
  );
}
