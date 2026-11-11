"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/client/auth";
import { Fingerprint } from "lucide-react";

export default function SignupForm({ username }: { username: string }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const profilePath = username
    ? `/dashboard/profile?username=${encodeURIComponent(username)}`
    : "/dashboard/profile";

  async function signUpWithPasskey() {
    setBusy(true);
    setError("");
    try {
      const result = await authClient.passkey.addPasskey({ createSession: true });
      if (result.error) setError(result.error.message ?? "Could not create your passkey.");
      else window.location.assign(profilePath);
    } catch {
      setError("Could not create your passkey. Please try again.");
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
        <h1 className="mt-7 text-4xl font-semibold tracking-[-.05em]">Let’s make it yours.</h1>
        <p className="mt-3 text-sm leading-6 text-muted">
          Create a passkey to keep your page yours. No password to remember.
        </p>
        {username && (
          <p className="mt-5 break-all text-sm text-ink">
            {username.toLowerCase()}.linkeh.ca{" "}
            <span className="text-muted">is your starting idea</span>
          </p>
        )}
        <Button
          type="button"
          disabled={busy}
          onClick={() => void signUpWithPasskey()}
          className="mt-6 w-full"
        >
          {busy ? "Creating passkey…" : "Create account with a passkey"}
        </Button>
        {error && (
          <p role="alert" className="mt-4 text-sm text-danger">
            {error}
          </p>
        )}
        <p className="mt-4 text-xs leading-5 text-muted">
          Keep your passkey safe. Linkeh doesn’t offer account recovery yet.
        </p>
        <p className="mt-8 text-center text-sm text-muted">
          Already have an account?{" "}
          <Link
            className="font-medium text-accent"
            href={`/login?next=${encodeURIComponent(profilePath)}`}
          >
            Sign in
          </Link>
        </p>
      </section>
    </main>
  );
}
