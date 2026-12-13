"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/client/auth";

export function RestorePasskey() {
  const tokenRef = useRef<string | null>(null);
  const [label, setLabel] = useState("");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const token = tokenRef.current ?? window.location.hash.slice(1);
    tokenRef.current = token;
    history.replaceState(null, "", window.location.pathname);
    if (!/^[a-f0-9]{64}$/.test(token)) {
      setError("This recovery link is invalid or has already been used. Request a new one.");
      return;
    }
    const controller = new AbortController();
    void fetch("/api/recovery/redeem", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) throw new Error("invalid");
        setReady(true);
      })
      .catch((cause: unknown) => {
        if (!(cause instanceof Error && cause.name === "AbortError"))
          setError("This recovery link is invalid or expired. Request a new one.");
      });
    return () => controller.abort();
  }, []);
  async function restore() {
    setBusy(true);
    setError("");
    try {
      const result = await authClient.passkey.addPasskey({
        context: "linkeh-passkey-recovery",
        createSession: true,
        name: label.trim(),
      });
      if (result.error)
        setError(
          result.error.message ?? "Couldn’t create a passkey. Try again or request a new link.",
        );
      else window.location.assign("/dashboard/settings#passkeys");
    } catch {
      setError("Couldn’t create a passkey. Try again or request a new link.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="mx-auto flex min-h-[100svh] max-w-lg items-center px-4 py-6 sm:px-5 sm:py-12">
      <div className="min-w-0 w-full rounded-2xl border border-line bg-surface p-5 [overflow-wrap:anywhere] sm:p-8">
        <h1 className="text-2xl font-semibold tracking-tight">Create a new passkey</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Save a new passkey on this device or in your password manager to regain access. Your
          recovery link doesn’t sign you in by itself.
        </p>
        {ready && (
          <label className="setup-field mt-5">
            <span>Passkey name</span>
            <Input
              required
              maxLength={80}
              placeholder="e.g. My new laptop"
              value={label}
              disabled={busy}
              onChange={(event) => setLabel(event.target.value)}
            />
          </label>
        )}
        {ready && (
          <Button
            type="button"
            onClick={() => void restore()}
            disabled={busy || !label.trim()}
            className="mt-6 w-full"
          >
            {busy ? "Creating passkey…" : "Create a passkey"}
          </Button>
        )}
        {!ready && !error && (
          <p role="status" className="mt-6 text-sm text-muted-foreground">
            Checking your recovery link…
          </p>
        )}
        {error && (
          <p role="alert" className="mt-6 text-sm text-danger">
            {error}
          </p>
        )}
        <Link
          href="/recovery"
          className="mt-3 inline-flex min-h-11 items-center text-sm text-muted-foreground hover:text-ink"
        >
          Request another link
        </Link>
      </div>
    </main>
  );
}
