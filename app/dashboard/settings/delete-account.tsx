"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import FolderDown from "lucide-react/icons/folder-down";
import { authClient } from "@/lib/client/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { deleteAccount, prepareAccountDeletion } from "./actions";

type Proof = Extract<Awaited<ReturnType<typeof prepareAccountDeletion>>, { ok: true }>;
export function DeleteAccount() {
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [proof, setProof] = useState<Proof | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void prepareAccountDeletion()
      .then((result) => {
        if (cancelled) return;
        if (result.ok) setProof(result);
        else setError(result.error);
      })
      .catch(() => {
        if (!cancelled) setError("Couldn’t check your account. Please try again.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);
  function changeOpen(next: boolean) {
    if (busy) return;
    setOpen(next);
    setProof(null);
    setError("");
    setConfirmation("");
    setLoading(next);
  }
  async function remove() {
    if (!proof || confirmation !== "DELETE") return;
    setBusy(true);
    setError("");
    try {
      const verified = await authClient.signIn.passkey();
      if (verified.error) {
        setError(verified.error.message ?? "Passkey verification failed.");
        return;
      }
      const result = await deleteAccount(proof);
      if (!result.ok) {
        setError(result.error);
        setProof(null);
        return;
      }
      window.location.assign("/");
    } catch {
      setError(
        "Couldn’t complete deletion. Some images may already have been removed. Please refresh and try again.",
      );
      setProof(null);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="mt-4 rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-surface-raised text-ink">
          <FolderDown size={19} aria-hidden="true" />
        </span>
        <h3 className="font-medium">Your data</h3>
      </div>
      <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
        Download your account and page data, or permanently delete your account and all its pages.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Button render={<a href="/api/account/export" />} nativeButton={false} variant="secondary">
          Download data
        </Button>
        <Button variant="ghost" className="text-danger" onClick={() => changeOpen(true)}>
          Delete account
        </Button>
      </div>
      <p className="mt-3 text-xs leading-5 text-muted-foreground">
        The JSON export includes your pages and account details; images are linked, not included as
        files.
      </p>
      <AlertDialog open={open} onOpenChange={changeOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete your account?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes all your pages, short links, analytics, passkeys, and
              uploaded images. You can’t undo it. Cached copies may remain outside Linkeh.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <p className="mt-4 text-sm text-muted-foreground">
            Disconnect any custom domains first. You’ll verify with a passkey before deletion.
          </p>
          {error && (
            <p role="alert" className="mt-3 text-sm text-danger">
              {error}{" "}
              {error.toLowerCase().includes("domain") && (
                <Link href="/dashboard/domains" className="underline underline-offset-2">
                  Manage domains
                </Link>
              )}
            </p>
          )}
          <label className="mt-4 grid gap-2 text-sm">
            Type DELETE to confirm
            <Input
              autoComplete="off"
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              disabled={busy}
              className="min-h-11 rounded-lg border border-line bg-canvas px-3 text-base"
            />
          </label>
          <AlertDialogFooter>
            <AlertDialogCancel render={<Button variant="secondary" disabled={busy} />}>
              Cancel
            </AlertDialogCancel>
            <Button
              onClick={() => void remove()}
              disabled={busy || loading || !proof || confirmation !== "DELETE"}
              className="bg-danger text-black hover:bg-danger/85"
            >
              {busy ? "Deleting…" : loading ? "Checking…" : "Verify and delete"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
