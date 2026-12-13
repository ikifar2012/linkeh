"use client";

import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useDashboardSection } from "@/lib/client/use-dashboard-section";
import { useEffect, useRef, useState } from "react";
import KeyRound from "lucide-react/icons/key-round";
import Copy from "lucide-react/icons/copy";
import Check from "lucide-react/icons/check";
import Monitor from "lucide-react/icons/monitor";
import { authClient } from "@/lib/client/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { listActiveSessions, removePasskey as removePasskeyAction } from "./actions";
import { RecoveryEmail } from "./recovery-email";
import { DeleteAccount } from "./delete-account";
import { AnalyticsPrivacy } from "./analytics-privacy";
import { NameForm } from "@/app/account/setup/name-form";

const sections = ["account", "passkeys", "sessions", "privacy"] as const;
type PasskeyRecord = { id: string; name?: string | null; createdAt?: Date | string | null };
type SessionRecord = {
  id: string;
  userAgent?: string | null;
  createdAt: Date | string;
  expiresAt: Date | string;
};
function sessionDevice(agent?: string | null) {
  if (!agent) return "Unknown device";
  const browser = /Edg\//.test(agent)
    ? "Edge"
    : /OPR\//.test(agent)
      ? "Opera"
      : /Firefox\//.test(agent)
        ? "Firefox"
        : /Chrome\//.test(agent)
          ? "Chrome"
          : /Safari\//.test(agent)
            ? "Safari"
            : "Browser";
  const device = /iPhone/.test(agent)
    ? "iPhone"
    : /iPad/.test(agent)
      ? "iPad"
      : /Android/.test(agent)
        ? "Android"
        : /Windows/.test(agent)
          ? "Windows"
          : /Macintosh/.test(agent)
            ? "Mac"
            : /Linux/.test(agent)
              ? "Linux"
              : "unknown device";
  return `${browser} on ${device}`;
}
const sessionDate = (value: Date | string) =>
  new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeZone: "UTC" }).format(
    new Date(value),
  );

export default function SettingsForm({
  userId,
  currentSessionId,
  firstName,
  lastName,
}: {
  userId: string;
  currentSessionId: string;
  firstName: string;
  lastName: string;
}) {
  const requested = useRef(new Set<string>());
  const [section, selectSection] = useDashboardSection(sections);
  const [busy, setBusy] = useState<"add" | "remove" | "rename" | "signout" | "signout-all" | null>(
    null,
  );
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "error">("idle");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [passkeys, setPasskeys] = useState<PasskeyRecord[]>([]);
  const [passkeyName, setPasskeyName] = useState("");
  const [loading, setLoading] = useState(true);
  const [pendingRemoval, setPendingRemoval] = useState<PasskeyRecord | null>(null);
  const [editingPasskey, setEditingPasskey] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [sessionsError, setSessionsError] = useState("");
  const [confirmSignoutAll, setConfirmSignoutAll] = useState(false);
  async function copyUserId() {
    try {
      await navigator.clipboard.writeText(userId);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("error");
    }
  }
  useEffect(() => {
    if (section !== "passkeys" || !loading || requested.current.has(section)) return;
    requested.current.add(section);
    void authClient.passkey
      .listUserPasskeys()
      .then((result) => {
        if (result.data) setPasskeys(result.data);
        if (result.error) setError(result.error.message ?? "Could not load passkeys.");
      })
      .catch(() => setError("Could not load passkeys. Please refresh the page."))
      .finally(() => setLoading(false));
  }, [section, loading]);
  useEffect(() => {
    if (section !== "sessions" || !sessionsLoading || requested.current.has(section)) return;
    requested.current.add(section);
    void listActiveSessions()
      .then((result) => {
        if (!result.ok) setSessionsError(result.error);
        else setSessions(result.sessions);
      })
      .catch(() => setSessionsError("Could not load active sessions. Please refresh the page."))
      .finally(() => setSessionsLoading(false));
  }, [section, sessionsLoading]);
  async function renamePasskey(id: string) {
    const name = editName.trim();
    if (!name || name.length > 80) {
      setError("Enter a passkey name of up to 80 characters.");
      return;
    }
    setBusy("rename");
    setError("");
    setMessage("");
    try {
      const result = await authClient.passkey.updatePasskey({ id, name });
      if (result.error) setError(result.error.message ?? "Could not rename the passkey.");
      else {
        setPasskeys((current) =>
          current.map((passkey) => (passkey.id === id ? { ...passkey, name } : passkey)),
        );
        setEditingPasskey(null);
        setMessage("Passkey renamed.");
      }
    } catch {
      setError("Could not rename the passkey. Please try again.");
    } finally {
      setBusy(null);
    }
  }
  async function addPasskey() {
    if (!passkeyName.trim()) return setError("Name your new passkey first.");
    setBusy("add");
    setMessage("");
    setError("");
    try {
      const result = await authClient.passkey.addPasskey({
        name: passkeyName.trim(),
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
  async function logoutAll() {
    setBusy("signout-all");
    setSessionsError("");
    try {
      const result = await authClient.revokeSessions();
      if (result.error || !result.data?.status) {
        setSessionsError(result.error?.message ?? "Could not sign out all devices.");
        return;
      }
      window.location.assign("/");
    } catch {
      setSessionsError("Could not sign out all devices. Please try again.");
    } finally {
      setBusy(null);
    }
  }
  return (
    <main className="mx-auto w-full max-w-5xl px-4 pb-12 pt-6 sm:px-6 lg:px-8 lg:pt-8">
      <header className="border-b border-line pb-6">
        <p className="text-sm text-muted-foreground">Creator studio</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-[-.04em]">Account settings</h1>
        <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
          Manage how you sign in, recover your account, and control your data.
        </p>
      </header>
      <Tabs
        value={section}
        onValueChange={(value) => selectSection(String(value))}
        className="mt-5"
      >
        <TabsList aria-label="Settings" className="!grid grid-cols-2 sm:grid-cols-4">
          <TabsTrigger value="account">Account</TabsTrigger>
          <TabsTrigger value="passkeys">Passkeys</TabsTrigger>
          <TabsTrigger value="sessions">Devices</TabsTrigger>
          <TabsTrigger value="privacy">Privacy</TabsTrigger>
        </TabsList>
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

        <TabsContent value="account" keepMounted>
          <section
            className="mt-4 rounded-2xl border border-line bg-surface p-5 sm:p-6"
            aria-labelledby="account-details-heading"
          >
            <h2 id="account-details-heading" className="text-lg font-semibold">
              Account details
            </h2>
            <NameForm firstName={firstName} lastName={lastName} />
            <RecoveryEmail embedded />
            <div className="mt-6 flex flex-wrap items-start justify-between gap-4 border-t border-line pt-6">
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
          </section>
        </TabsContent>
        <TabsContent value="passkeys" keepMounted>
          <div className="mt-4 [&>section]:mt-0">
            <section className="mt-4 scroll-mt-20 md:scroll-mt-6 rounded-2xl border border-line bg-surface p-5 sm:p-6">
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
                    {editingPasskey === passkey.id ? (
                      <form
                        className="flex min-w-0 flex-1 flex-wrap items-end gap-2"
                        onSubmit={(event) => {
                          event.preventDefault();
                          void renamePasskey(passkey.id);
                        }}
                      >
                        <label className="grid min-w-0 flex-1 gap-1 text-xs text-muted-foreground">
                          Passkey name
                          <Input
                            value={editName}
                            onChange={(event) => setEditName(event.target.value)}
                            maxLength={80}
                            required
                            autoFocus
                            disabled={busy !== null}
                          />
                        </label>
                        <Button type="submit" disabled={busy !== null || !editName.trim()}>
                          Save
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          disabled={busy !== null}
                          onClick={() => setEditingPasskey(null)}
                        >
                          Cancel
                        </Button>
                      </form>
                    ) : (
                      <>
                        <span className="min-w-0 flex-1 break-words">
                          {passkey.name || "Passkey"}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          aria-label={`Rename ${passkey.name || "passkey"}`}
                          disabled={busy !== null}
                          onClick={() => {
                            setEditingPasskey(passkey.id);
                            setEditName(passkey.name ?? "");
                            setError("");
                          }}
                        >
                          Rename
                        </Button>
                      </>
                    )}
                    <Button
                      variant="destructive-ghost"
                      type="button"
                      aria-label={`Remove ${passkey.name || "passkey"}`}
                      disabled={
                        busy !== null || passkeys.length < 2 || editingPasskey === passkey.id
                      }
                      onClick={() => setPendingRemoval(passkey)}
                      className="min-h-11 shrink-0 px-2"
                    >
                      Remove
                    </Button>
                  </li>
                ))}
              </ul>
              {!loading && passkeys.length === 1 && (
                <p className="mt-3 text-sm leading-6 text-muted-foreground">
                  You have one passkey. Add another on a different device or security key as a
                  backup.
                </p>
              )}
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void addPasskey();
                }}
              >
                <label className="setup-field mt-5 max-w-sm">
                  <span>Name your new passkey</span>
                  <Input
                    required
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
        </TabsContent>
        <TabsContent value="sessions" keepMounted>
          <section
            className="mt-4 rounded-2xl border border-line bg-surface p-5 sm:p-6"
            aria-labelledby="sessions-heading"
          >
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-surface-raised text-ink">
                <Monitor size={19} aria-hidden="true" />
              </span>
              <h3 id="sessions-heading" className="font-medium">
                Active sessions
              </h3>
            </div>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Devices and browsers currently signed in to your account. Device details are based on
              information sent by the browser.
            </p>
            {sessionsLoading && (
              <p role="status" className="mt-4 text-sm text-muted-foreground">
                Loading active sessions…
              </p>
            )}
            {sessionsError && (
              <p role="alert" className="mt-4 text-sm text-danger">
                {sessionsError}
              </p>
            )}
            {!sessionsLoading && !sessionsError && sessions.length === 0 && (
              <p className="mt-4 text-sm text-muted-foreground">No active sessions found.</p>
            )}
            {sessions.length > 0 && (
              <ul className="mt-4 space-y-2">
                {sessions.map((session) => (
                  <li key={session.id} className="rounded-xl border border-line px-4 py-3 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{sessionDevice(session.userAgent)}</span>
                      {session.id === currentSessionId && (
                        <span className="rounded-full bg-surface-raised px-2 py-0.5 text-xs text-muted-foreground">
                          This session
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Signed in {sessionDate(session.createdAt)} · Expires{" "}
                      {sessionDate(session.expiresAt)} (UTC)
                    </p>
                  </li>
                ))}
              </ul>
            )}
            <Button
              type="button"
              variant="destructive-ghost"
              className="mt-4"
              disabled={busy !== null}
              onClick={() => setConfirmSignoutAll(true)}
            >
              Sign out all devices
            </Button>
          </section>
        </TabsContent>
        <TabsContent value="privacy" keepMounted>
          <div className="mt-6">
            <h2 className="text-xl font-semibold tracking-tight">Privacy &amp; data</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              Manage the information associated with your account.
            </p>
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-2 lg:items-start [&>section]:mt-0">
            <AnalyticsPrivacy />
            <DeleteAccount />
          </div>
        </TabsContent>
      </Tabs>
      <section className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6">
        <div>
          <h2 className="font-medium">Sign out</h2>
          <p className="mt-1 text-sm text-muted-foreground">End your session on this device.</p>
        </div>
        <Button variant="secondary" onClick={() => void logout()} disabled={busy !== null}>
          {busy === "signout" ? "Signing out…" : "Sign out"}
        </Button>
      </section>
      <ConfirmDialog
        open={confirmSignoutAll}
        onOpenChange={setConfirmSignoutAll}
        title="Sign out all devices?"
        description="This ends every session, including this one. You’ll need a passkey to sign in again."
        actionLabel="Sign out all devices"
        disabled={busy !== null}
        onConfirm={() => {
          setConfirmSignoutAll(false);
          void logoutAll();
        }}
      />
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
    </main>
  );
}
