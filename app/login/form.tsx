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
    <main className="min-h-[100svh] bg-canvas px-5 py-6 text-ink sm:px-8 sm:py-8">
      <header className="mx-auto flex max-w-6xl items-center justify-between border-b border-line pb-4">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-2xl font-semibold tracking-[-.08em]"
        >
          <BrandMark />
          <span>
            linkeh<span className="text-accent">.</span>
          </span>
        </Link>
        <span className="text-xs text-muted-foreground">Creator studio / Sign in</span>
      </header>
      <section className="mx-auto grid min-h-[calc(100svh-7rem)] max-w-6xl items-center gap-10 py-12 lg:grid-cols-[1fr_0.8fr] lg:gap-20">
        <div className="max-w-xl">
          <p className="flex items-center gap-3 text-xs font-semibold tracking-[.12em] text-muted-foreground">
            <span className="h-px w-8 bg-accent" /> YOUR SPACE IS HERE
          </p>
          <h1 className="mt-6 text-5xl font-semibold leading-[1.02] tracking-[-.06em] sm:text-6xl">
            Welcome back.
          </h1>
          <p className="mt-5 max-w-md text-base leading-7 text-muted-foreground">
            Pick up where you left off and keep your page feeling like you.
          </p>
        </div>
        <div className="w-full max-w-md rounded-xl border border-line bg-surface p-6 sm:p-8 lg:justify-self-end">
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
          <p className="mt-4 text-sm">
            <Link
              href="/recovery"
              className="text-muted-foreground underline-offset-4 hover:underline"
            >
              Lost your passkey?
            </Link>
          </p>
          {error && (
            <p role="alert" className="mt-4 text-sm text-danger">
              {error}
            </p>
          )}
          <p className="mt-6 border-t border-line pt-5 text-sm text-muted-foreground">
            New to Linkeh?{" "}
            <Link
              className="font-semibold text-accent underline underline-offset-4"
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
