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
      else window.location.assign(`/recovery/setup?next=${encodeURIComponent(profilePath)}`);
    } catch {
      setError("Could not create your passkey. Please try again.");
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
        <span className="text-xs text-muted-foreground">Creator studio / Create account</span>
      </header>
      <section className="mx-auto grid min-h-[calc(100svh-7rem)] max-w-6xl items-center gap-10 py-12 lg:grid-cols-[1fr_0.8fr] lg:gap-20">
        <div className="max-w-xl">
          <p className="flex items-center gap-3 text-xs font-semibold tracking-[.12em] text-muted-foreground">
            <span className="h-px w-8 bg-accent" /> START WITH YOUR NAME
          </p>
          <h1 className="mt-6 text-5xl font-semibold leading-[1.02] tracking-[-.06em] sm:text-6xl">
            Let’s make it yours.
          </h1>
          <p className="mt-5 max-w-md text-base leading-7 text-muted-foreground">
            Choose a passkey, then shape a page for the work and people you want to share.
          </p>
          {username && (
            <p className="mt-8 inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-1 border-l-2 border-accent pl-4 text-sm">
              <span className="font-semibold break-all">{username.toLowerCase()}.linkeh.ca</span>
              <span className="text-muted-foreground">is your starting idea</span>
            </p>
          )}
        </div>
        <div className="w-full max-w-md rounded-xl border border-line bg-surface p-6 sm:p-8 lg:justify-self-end">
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
            {busy ? "Creating passkey…" : "Create account with passkey"}
          </Button>
          {!recoveryAvailable && (
            <p role="status" className="mt-4 text-sm text-muted-foreground">
              Account creation is temporarily unavailable while recovery email is being configured.
            </p>
          )}
          {error && (
            <p role="alert" className="mt-4 text-sm text-danger">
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
          <p className="mt-6 border-t border-line pt-5 text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link
              className="font-semibold text-accent underline underline-offset-4"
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
