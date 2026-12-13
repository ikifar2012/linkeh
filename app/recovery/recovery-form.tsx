"use client";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requestPasskeyRecovery } from "./actions";

export function RecoveryForm() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  return (
    <main className="mx-auto flex min-h-[100svh] max-w-lg items-center px-4 py-6 sm:px-5 sm:py-12">
      <div className="min-w-0 w-full rounded-2xl border border-line bg-surface p-5 [overflow-wrap:anywhere] sm:p-8">
        <Link
          href="/login"
          className="-mt-2 inline-flex min-h-11 items-center text-sm text-muted-foreground hover:text-ink"
        >
          ← Back to sign in
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Recover your passkey</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Enter the recovery email you verified in settings. We’ll send a link to create a new
          passkey.
        </p>
        {sent ? (
          <p role="status" className="mt-6 text-sm leading-6">
            If that address is set up for recovery, a link is on its way. Check your inbox and spam
            folder.
          </p>
        ) : (
          <form
            className="mt-6 grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              setBusy(true);
              setError("");
              void requestPasskeyRecovery(email)
                .then((result) => {
                  if (result.ok) setSent(true);
                  else setError(result.error ?? "Please try again.");
                })
                .catch(() => setError("Couldn’t process your request. Please try again."))
                .finally(() => setBusy(false));
            }}
          >
            <label className="grid gap-2 text-sm font-medium">
              Recovery email
              <Input
                type="email"
                required
                maxLength={254}
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="editor-input"
              />
            </label>
            <Button type="submit" disabled={busy}>
              {busy ? "Sending…" : "Send recovery link"}
            </Button>
          </form>
        )}
        {error && (
          <p role="alert" className="mt-4 text-sm text-danger">
            {error}
          </p>
        )}
        <p className="mt-6 text-xs leading-5 text-muted-foreground">
          If you didn’t add a recovery email, try another passkey or your password manager’s passkey
          sync.
        </p>
      </div>
    </main>
  );
}
