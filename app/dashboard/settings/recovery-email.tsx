"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  recoveryEmailStatus,
  removeRecoveryEmail,
  sendRecoveryVerification,
  verifyRecoveryEmail,
} from "@/app/recovery/actions";

export function RecoveryEmail() {
  const [configured, setConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState<string | null>(null);
  const [candidate, setCandidate] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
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
      const result = await sendRecoveryVerification(candidate);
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
        setMessage("Recovery email verified.");
      }
    } catch {
      setError("Couldn’t verify the code. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await removeRecoveryEmail();
      if (!result.ok) setError("Couldn’t remove your recovery email.");
      else {
        setEmail(null);
        setMessage("Recovery email removed.");
      }
    } catch {
      setError("Couldn’t remove your recovery email.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      className="mt-4 rounded-xl border border-line bg-surface p-5 sm:p-6"
      aria-labelledby="recovery-email-heading"
    >
      <h2 id="recovery-email-heading" className="font-medium">
        Recovery email
      </h2>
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
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={() => setConfirmRemove(true)}
                className="text-danger"
              >
                Remove
              </Button>
            </div>
          )}
          {!configured && (
            <p className="mt-4 text-sm text-muted-foreground">
              Recovery email isn’t available until the site owner configures email delivery. Add
              another passkey as a backup.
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
                  {busy ? "Please wait…" : "Send verification code"}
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
      <ConfirmDialog
        open={confirmRemove}
        onOpenChange={setConfirmRemove}
        title="Remove recovery email?"
        description="You’ll need another passkey to regain access if you lose this one."
        actionLabel="Remove email"
        disabled={busy}
        onConfirm={() => {
          setConfirmRemove(false);
          void remove();
        }}
      />
    </section>
  );
}
