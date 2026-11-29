"use client";

import { useEffect, useState } from "react";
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
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <p className="text-sm text-muted-foreground">Account settings</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-[-.04em]">Your account.</h1>
      <section className="mt-6 rounded-xl border border-line bg-surface p-5 sm:p-6">
        <h2 className="font-medium">User ID</h2>
        <p className="mt-2 text-sm text-muted-foreground">Your unique account identifier.</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <code className="min-w-0 break-all text-sm">{userId}</code>
          <Button
            type="button"
            variant="secondary"
            onClick={() => void copyUserId()}
          >
            {copyStatus === "copied" ? "Copied" : "Copy user ID"}
          </Button>
        </div>
        <p role="status" className={copyStatus === "error" ? "mt-2 text-sm text-danger" : "sr-only"}>
          {copyStatus === "copied"
            ? "User ID copied."
            : copyStatus === "error"
              ? "Couldn’t copy your user ID. Select it above to copy it."
              : ""}
        </p>
      </section>
      <section className="mt-4 rounded-xl border border-line bg-surface p-5 sm:p-6">
        <h2 className="font-medium">Sign out</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          End your current Linkeh session on this device.
        </p>
        <Button
          variant="secondary"
          onClick={() => void logout()}
          disabled={busy !== null}
          className="mt-5"
        >
          {busy === "signout" ? "Signing out…" : "Sign out"}
        </Button>
      </section>
      <section
        id="passkeys"
        className="mt-4 scroll-mt-6 rounded-xl border border-line bg-surface p-5 sm:p-6"
      >
        <h2 className="font-medium">Passkeys</h2>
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
      <AnalyticsPrivacy />
      <RecoveryEmail />
      <DeleteAccount />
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
