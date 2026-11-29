"use client";

import { useEffect, useState } from "react";
import Mail from "lucide-react/icons/mail";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/client/auth";
import {
  prepareRecoveryEmailChange,
  recoveryEmailStatus,
  sendRecoveryVerification,
  verifyRecoveryEmail,
} from "@/app/recovery/actions";

export function RecoveryEmail({
  required = false,
  returnTo = "/dashboard",
  embedded = false,
}: {
  required?: boolean;
  returnTo?: string;
  embedded?: boolean;
}) {
  const [configured, setConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState<string | null>(null);
  const [candidate, setCandidate] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    void recoveryEmailStatus()
      .then((result) => {
        setConfigured(result.configured);
        setEmail(result.email);
      })
      .catch(() => setError("Couldn’t load recovery settings."))
      .finally(() => setLoading(false));
  }, []);
  async function send() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const proof = await prepareRecoveryEmailChange(candidate);
      if (!proof.ok) {
        setError(proof.error);
        return;
      }
      const verified = await authClient.signIn.passkey();
      if (verified.error) {
        setError(verified.error.message ?? "Passkey verification failed.");
        return;
      }
      const result = await sendRecoveryVerification(candidate, proof);
      if (!result.ok) setError(result.error ?? "Couldn’t send the code.");
      else {
        setSent(true);
        setMessage("Check your email for an eight-digit code.");
      }
    } catch {
      setError("Couldn’t send the code. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  async function verify() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await verifyRecoveryEmail(code);
      if (!result.ok) setError(result.error ?? "Couldn’t verify the code.");
      else {
        setEmail(result.email ?? null);
        setSent(false);
        setCode("");
        setCandidate("");
        if (required) {
          window.location.assign(returnTo);
          return;
        }
        setMessage("Recovery email verified.");
      }
    } catch {
      setError("Couldn’t verify the code. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      className={
        embedded
          ? "mt-6 border-t border-line pt-6"
          : "mt-4 rounded-2xl border border-line bg-surface p-5 sm:p-6"
      }
      aria-labelledby="recovery-email-heading"
    >
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-surface-raised text-ink">
          <Mail size={19} aria-hidden="true" />
        </span>
        <h2 id="recovery-email-heading" className="font-medium">
          Recovery email
        </h2>
      </div>
      <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
        If you lose your passkeys, a verified email can help you create a new one. Passkeys remain
        the way you sign in.
      </p>
      {loading ? (
        <p role="status" className="mt-4 text-sm text-muted-foreground">
          Loading recovery settings…
        </p>
      ) : (
        <>
          {email && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line p-3">
              <span className="min-w-0 break-all text-sm">
                {email} <span className="text-xs text-muted-foreground">· Verified</span>
              </span>
            </div>
          )}
          {required && email && (
            <Button type="button" onClick={() => window.location.assign(returnTo)} className="mt-4">
              Continue
            </Button>
          )}
          {!configured && (
            <p className="mt-4 text-sm text-muted-foreground">
              Recovery email isn’t available until the site owner configures email delivery. Your
              existing recovery address, if any, remains unchanged.
            </p>
          )}
          {configured && (
            <form
              className="mt-4 grid max-w-md gap-3"
              onSubmit={(event) => {
                event.preventDefault();
                void send();
              }}
            >
              <label className="grid gap-2 text-sm">
                {email ? "Change recovery email" : "Email address"}
                <Input
                  type="email"
                  required
                  maxLength={254}
                  autoComplete="email"
                  value={candidate}
                  onChange={(event) => {
                    setCandidate(event.target.value);
                    setSent(false);
                  }}
                  disabled={busy}
                  className="min-h-11 w-full rounded-lg border border-line bg-canvas px-3 text-base"
                />
              </label>
              <div>
                <Button variant="secondary" type="submit" disabled={busy}>
                  {busy ? "Please wait…" : "Verify passkey and send code"}
                </Button>
              </div>
            </form>
          )}
          {sent && (
            <form
              className="mt-4 grid max-w-md gap-3"
              onSubmit={(event) => {
                event.preventDefault();
                void verify();
              }}
            >
              <label className="grid gap-2 text-sm">
                Verification code
                <Input
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{8}"
                  maxLength={8}
                  required
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  disabled={busy}
                  className="min-h-11 w-full rounded-lg border border-line bg-canvas px-3 text-base"
                />
              </label>
              <div>
                <Button type="submit" disabled={busy}>
                  Verify email
                </Button>
              </div>
            </form>
          )}
        </>
      )}
      {message && (
        <p role="status" className="mt-4 text-sm">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-4 text-sm text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
