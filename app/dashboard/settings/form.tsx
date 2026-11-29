"use client";

import { useEffect, useState } from "react";
import KeyRound from "lucide-react/icons/key-round";
import Copy from "lucide-react/icons/copy";
import Check from "lucide-react/icons/check";
import { authClient } from "@/lib/client/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { removePasskey as removePasskeyAction } from "./actions";
import { RecoveryEmail } from "./recovery-email";
import { DeleteAccount } from "./delete-account";
import { AnalyticsPrivacy } from "./analytics-privacy";

type PasskeyRecord = { id: string; name?: string | null; createdAt?: Date | string | null };

export default function SettingsForm({ userId }: { userId: string }) {
  const [busy, setBusy] = useState<"add" | "remove" | "signout" | null>(null);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "error">("idle");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [passkeys, setPasskeys] = useState<PasskeyRecord[]>([]);
  const [passkeyName, setPasskeyName] = useState("");
  const [loading, setLoading] = useState(true);
  const [pendingRemoval, setPendingRemoval] = useState<PasskeyRecord | null>(null);
  async function copyUserId() {
    try {
      await navigator.clipboard.writeText(userId);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("error");
    }
  }
  useEffect(() => {
    void authClient.passkey
      .listUserPasskeys()
      .then((result) => {
        if (result.data) setPasskeys(result.data);
        if (result.error) setError(result.error.message ?? "Could not load passkeys.");
      })
      .catch(() => setError("Could not load passkeys. Please refresh the page."))
      .finally(() => setLoading(false));
  }, []);
  async function addPasskey() {
    setBusy("add");
    setMessage("");
    setError("");
    try {
      const result = await authClient.passkey.addPasskey({
        name: passkeyName.trim() || undefined,
      });
      if (result.error) setError(result.error.message ?? "Could not add a passkey.");
      else {
        setPasskeyName("");
        setMessage("Passkey added.");
        try {
          const refreshed = await authClient.passkey.listUserPasskeys();
          if (refreshed.data) setPasskeys(refreshed.data);
          else setMessage("Passkey added. Refresh the page to see your updated list.");
        } catch {
          setMessage("Passkey added. Refresh the page to see your updated list.");
        }
      }
    } catch {
      setError("Could not add a passkey. Please try again.");
    } finally {
      setBusy(null);
    }
  }
  async function removePasskey(id: string) {
    setBusy("remove");
    setMessage("");
    setError("");
    try {
      const result = await removePasskeyAction(id);
      if (!result.ok) setError(result.error);
      else {
        setPasskeys((current) => current.filter((passkey) => passkey.id !== id));
        setMessage("Passkey removed.");
      }
    } catch {
      setError("Could not remove that passkey. Please try again.");
    } finally {
      setBusy(null);
    }
  }
  async function logout() {
    setBusy("signout");
    setError("");
    setMessage("");
    try {
      const result = await authClient.signOut();
      if (result.error) setError(result.error.message ?? "Could not sign out.");
      else window.location.assign("/");
    } catch {
      setError("Could not sign out. Please try again.");
    } finally {
      setBusy(null);
    }
  }
  return (
    <main className="mx-auto w-full max-w-5xl px-4 pb-12 pt-8 sm:px-6 lg:px-8 lg:pt-12">
      <header className="border-b border-line pb-8">
        <h1 className="text-3xl font-semibold tracking-[-.04em] sm:text-4xl">Account settings</h1>
        <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
          Manage how you sign in, recover your account, and control your data.
        </p>
      </header>
      <section
        className="mt-8 rounded-2xl border border-line bg-surface p-5 sm:p-6"
        aria-labelledby="account-details-heading"
      >
        <h2 id="account-details-heading" className="text-lg font-semibold">
          Account details
        </h2>
        <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h3 className="text-base font-medium">Your user ID</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Your unique account identifier, useful when contacting support.
            </p>
            <code className="mt-4 block break-all text-sm text-ink">{userId}</code>
          </div>
          <Button type="button" variant="secondary" onClick={() => void copyUserId()}>
            {copyStatus === "copied" ? (
              <Check size={16} aria-hidden="true" />
            ) : (
              <Copy size={16} aria-hidden="true" />
            )}
            {copyStatus === "copied" ? "Copied" : "Copy user ID"}
          </Button>
        </div>
        <p
          role="status"
          className={copyStatus === "error" ? "mt-2 text-sm text-danger" : "sr-only"}
        >
          {copyStatus === "copied"
            ? "User ID copied."
            : copyStatus === "error"
              ? "Couldn’t copy your user ID. Select it above to copy it."
              : ""}
        </p>
        <RecoveryEmail embedded />
      </section>
      <div className="mt-10">
        <h2 className="text-xl font-semibold tracking-tight">Sign-in</h2>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          Keep access to your account, even if you lose a device.
        </p>
      </div>
      <div className="mt-4 [&>section]:mt-0">
        <section
          id="passkeys"
          className="mt-4 scroll-mt-6 rounded-2xl border border-line bg-surface p-5 sm:p-6"
        >
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-surface-raised text-ink">
              <KeyRound size={19} aria-hidden="true" />
            </span>
            <h3 className="font-medium">Passkeys</h3>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            Use Face ID, Touch ID, Windows Hello, a device PIN, or a security key. Add a second
            passkey so you have a backup.
          </p>
          {loading && (
            <p role="status" className="mt-4 text-sm text-muted-foreground">
              Loading your passkeys…
            </p>
          )}
          {!loading && !error && passkeys.length === 0 && (
            <p className="mt-4 text-sm text-muted-foreground">
              No passkeys are available on this account yet.
            </p>
          )}
          <ul className="mt-4 space-y-2">
            {passkeys.map((passkey) => (
              <li
                key={passkey.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line px-4 py-3 text-sm"
              >
                <span className="min-w-0 flex-1 break-words">{passkey.name || "Passkey"}</span>
                <Button
                  variant="ghost"
                  type="button"
                  aria-label={`Remove ${passkey.name || "passkey"}`}
                  disabled={busy !== null || passkeys.length < 2}
                  onClick={() => setPendingRemoval(passkey)}
                  className="min-h-11 shrink-0 px-2 text-danger disabled:opacity-50"
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>
          {!loading && passkeys.length === 1 && (
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              You have one passkey. Add another on a different device or security key as a backup.
            </p>
          )}
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void addPasskey();
            }}
          >
            <label className="mt-5 grid max-w-sm gap-2 text-sm text-muted-foreground">
              Name your new passkey (optional)
              <Input
                placeholder="For example, My iPhone"
                maxLength={80}
                value={passkeyName}
                disabled={busy !== null}
                onChange={(event) => setPasskeyName(event.target.value)}
              />
            </label>
            <Button type="submit" disabled={busy !== null} className="mt-4">
              {busy === "add" ? "Adding…" : "Add a passkey"}
            </Button>
          </form>
        </section>
      </div>
      <div className="mt-10">
        <h2 className="text-xl font-semibold tracking-tight">Privacy &amp; data</h2>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          Manage the information associated with your account.
        </p>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2 lg:items-start [&>section]:mt-0">
        <AnalyticsPrivacy />
        <DeleteAccount />
      </div>
      <section className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6">
        <div>
          <h2 className="font-medium">Sign out</h2>
          <p className="mt-1 text-sm text-muted-foreground">End your session on this device.</p>
        </div>
        <Button variant="secondary" onClick={() => void logout()} disabled={busy !== null}>
          {busy === "signout" ? "Signing out…" : "Sign out"}
        </Button>
      </section>
      <ConfirmDialog
        open={pendingRemoval !== null}
        onOpenChange={(open) => {
          if (!open) setPendingRemoval(null);
        }}
        title="Remove passkey?"
        description="You won’t be able to use this passkey to sign in again."
        actionLabel="Remove passkey"
        disabled={busy !== null}
        onConfirm={() => {
          if (pendingRemoval) void removePasskey(pendingRemoval.id);
          setPendingRemoval(null);
        }}
      />
      {error && (
        <p role="alert" className="mt-4 text-sm text-danger">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="mt-4 text-sm text-success">
          {message}
        </p>
      )}
    </main>
  );
}
