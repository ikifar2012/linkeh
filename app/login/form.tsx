"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/client/auth";
import { Fingerprint } from "lucide-react";

export default function LoginForm({
  returnPath,
  suggestedUsername,
}: {
  returnPath: string;
  suggestedUsername: string;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function signInWithPasskey() {
    setBusy(true);
    setError("");
    try {
      const result = await authClient.signIn.passkey({
        fetchOptions: { onSuccess: () => window.location.assign(returnPath) },
      });
      if (result.error) setError(result.error.message ?? "Unable to sign in with a passkey.");
    } catch {
      setError("Couldn’t sign in with your passkey. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-screen grid min-h-[100svh] place-items-center px-5 py-12">
      <section className="w-full max-w-sm text-center">
        <Link href="/" className="text-2xl font-semibold tracking-[-.06em]">
          linkeh.
        </Link>
        <div className="mx-auto mt-12 grid size-16 place-items-center rounded-3xl border border-white/15 bg-white/5 text-ink">
          <Fingerprint size={29} strokeWidth={1.5} aria-hidden="true" />
        </div>
        <h1 className="mt-7 text-4xl font-semibold tracking-[-.05em]">Welcome back.</h1>
        <p className="mt-3 text-sm leading-6 text-muted">
          Use the passkey saved on your device or in your password manager.
        </p>
        <div className="mt-6 grid gap-3">
          <Button
            type="button"
            disabled={busy}
            onClick={() => void signInWithPasskey()}
            className="w-full"
          >
            {busy ? "Waiting for passkey…" : "Continue with a passkey"}
          </Button>
        </div>
        {error && (
          <p role="alert" className="mt-4 text-sm text-danger">
            {error}
          </p>
        )}
        <p className="mt-8 text-center text-sm text-muted">
          New to Linkeh?{" "}
          <Link
            className="font-medium text-accent"
            href={
              suggestedUsername
                ? `/signup?username=${encodeURIComponent(suggestedUsername)}`
                : "/signup"
            }
          >
            Create an account
          </Link>
        </p>
      </section>
    </main>
  );
}
