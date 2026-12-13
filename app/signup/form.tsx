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
    <main className="min-h-[100svh] bg-canvas px-4 py-4 text-ink sm:px-8 sm:py-8">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 border-b border-line pb-4">
        <Link
          href="/"
          className="inline-flex min-h-11 shrink-0 items-center gap-2 text-xl sm:text-2xl font-semibold tracking-[-.08em]"
        >
          <BrandMark />
          <span>
            linkeh<span className="text-accent">.</span>
          </span>
        </Link>
        <span className="text-right text-xs text-muted-foreground">
          <span className="hidden sm:inline">Creator studio / </span>Create account
        </span>
      </header>
      <section className="mx-auto grid max-w-md items-center gap-7 py-8 sm:gap-10 sm:py-12 lg:min-h-[calc(100svh-9rem)] lg:max-w-6xl lg:grid-cols-[1fr_0.8fr] lg:gap-16">
        <div className="max-w-xl">
          <p className="flex items-center gap-3 text-xs font-semibold tracking-[.12em] text-muted-foreground">
            <span className="h-px w-8 bg-accent" /> START WITH YOUR NAME
          </p>
          <h1 className="mt-4 text-balance text-4xl sm:mt-6 font-semibold leading-[1.02] tracking-[-.06em] sm:text-6xl">
            Let’s make it yours.
          </h1>
          <p className="mt-3 max-w-md text-pretty text-base leading-6 sm:mt-5 sm:leading-7 text-muted-foreground">
            Choose a passkey, then shape a page for the work and people you want to share.
          </p>
          {username && (
            <p className="mt-5 inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-1 border-l-2 border-accent pl-4 text-sm">
              <span className="font-semibold break-all">{username.toLowerCase()}.linkeh.ca</span>
              <span className="text-muted-foreground">is your starting idea</span>
            </p>
          )}
        </div>
        <div className="w-full min-w-0 max-w-md rounded-2xl border border-line bg-surface p-4 min-[375px]:p-5 sm:p-8 lg:justify-self-end">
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
          <p className="mt-4 flex flex-wrap items-center gap-x-1.5 border-t border-line pt-2 text-sm text-muted-foreground">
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
