"use client";

import { BrandMark } from "@/components/brand-mark";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/client/auth";
import Fingerprint from "lucide-react/icons/fingerprint-pattern";
import KeyRound from "lucide-react/icons/key-round";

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
        fetchOptions: {
          // An MCP client's authorization request resumes at the returned URL.
          onSuccess: (ctx) => {
            const resume = ctx.data as { redirect?: boolean; url?: string } | null;
            window.location.assign(resume?.redirect && resume.url ? resume.url : returnPath);
          },
        },
      });
      if (result.error) setError(result.error.message ?? "Unable to sign in with a passkey.");
    } catch {
      setError("Couldn’t sign in with your passkey. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-screen grid min-h-svh place-items-center px-4 py-8 text-ink">
      <section className="w-full min-w-0 max-w-md">
        <header className="mb-6 text-center">
          <Link
            href="/"
            className="inline-flex min-h-11 shrink-0 items-center gap-2 text-xl sm:text-2xl font-semibold tracking-[-.08em]"
          >
            <BrandMark />
            <span>
              linkeh<span className="text-accent">.</span>
            </span>
          </Link>
          <h1 className="mt-5 text-balance text-3xl font-semibold tracking-[-.045em] sm:text-4xl">
            Welcome back
          </h1>
        </header>
        <div className="auth-panel rounded-3xl border border-line bg-surface p-5 sm:p-7">
          <div className="flex items-center gap-3 border-b border-line pb-5">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-accent-contrast">
              <Fingerprint size={20} strokeWidth={1.7} aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold">Sign in with a passkey</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Use your device or password manager.
              </p>
            </div>
          </div>
          <div className="mt-6 grid gap-3">
            <Button
              type="button"
              disabled={busy}
              onClick={() => void signInWithPasskey()}
              className="min-h-12 w-full"
            >
              <KeyRound size={16} aria-hidden="true" />
              {busy ? "Waiting for passkey…" : "Continue with passkey"}
            </Button>
          </div>
          <p className="mt-1 text-sm">
            <Link
              href="/recovery"
              className="inline-flex min-h-11 items-center text-muted-foreground underline-offset-4 hover:text-ink hover:underline"
            >
              Lost your passkey?
            </Link>
          </p>
          {error && (
            <p role="alert" className="mt-4 text-sm leading-6 text-danger [overflow-wrap:anywhere]">
              {error}
            </p>
          )}
          <p className="mt-4 flex flex-wrap items-center justify-center gap-x-1.5 border-t border-line pt-2 text-sm text-muted-foreground">
            New to Linkeh?{" "}
            <Link
              className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-4"
              href={
                suggestedUsername
                  ? `/signup?username=${encodeURIComponent(suggestedUsername)}`
                  : "/signup"
              }
            >
              Create an account
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
