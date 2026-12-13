"use client";

import { BrandMark } from "@/components/brand-mark";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/client/auth";
import Fingerprint from "lucide-react/icons/fingerprint-pattern";
import KeyRound from "lucide-react/icons/key-round";

export default function SignupForm({
  username,
  privacyAvailable,
  recoveryAvailable,
}: {
  username: string;
  privacyAvailable: boolean;
  recoveryAvailable: boolean;
}) {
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
      else window.location.assign(`/account/setup?next=${encodeURIComponent(profilePath)}`);
    } catch {
      setError("Could not create your passkey. Please try again.");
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
            Create your account
          </h1>
          {username && (
            <p className="mt-3 inline-flex max-w-full flex-wrap items-center justify-center gap-x-2 gap-y-1 text-sm">
              <span className="font-semibold break-all">{username.toLowerCase()}.linkeh.ca</span>
              <span className="text-muted-foreground">is your preferred address</span>
            </p>
          )}
        </header>
        <div className="auth-panel rounded-3xl border border-line bg-surface p-5 sm:p-7">
          <div className="flex items-center gap-3 border-b border-line pb-5">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-accent-contrast">
              <Fingerprint size={20} strokeWidth={1.7} aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold">Create your passkey</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">No password to remember.</p>
            </div>
          </div>
          <Button
            type="button"
            disabled={busy || !recoveryAvailable}
            onClick={() => void signUpWithPasskey()}
            className="mt-6 min-h-12 w-full"
          >
            <KeyRound size={16} aria-hidden="true" />
            {busy ? "Creating passkey…" : "Create account"}
          </Button>
          {!recoveryAvailable && (
            <p role="status" className="mt-4 text-sm text-muted-foreground">
              Account creation is temporarily unavailable while recovery email is being configured.
            </p>
          )}
          {error && (
            <p role="alert" className="mt-4 text-sm leading-6 text-danger [overflow-wrap:anywhere]">
              {error}
            </p>
          )}
          <p className="mt-5 text-xs leading-5 text-muted-foreground">
            After creating your passkey, you’ll verify a recovery email so you can regain access if
            you lose it.
          </p>
          {privacyAvailable && (
            <p className="mt-4 text-xs text-muted-foreground">
              Learn how Linkeh handles your information in our{" "}
              <Link href="/privacy" className="underline underline-offset-4">
                privacy notice
              </Link>
              .
            </p>
          )}
          <p className="mt-4 flex flex-wrap items-center justify-center gap-x-1.5 border-t border-line pt-2 text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link
              className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-4"
              href={`/login?next=${encodeURIComponent(profilePath)}`}
            >
              Sign in
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
