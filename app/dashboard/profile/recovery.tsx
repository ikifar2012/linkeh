"use client";

import { Button } from "@/components/ui/button";
import { useState } from "react";
import Link from "next/link";
import { restorePublishedDraft, saveProfile, validateImportedProfile } from "./actions";

export default function DraftRecovery({
  recovery,
  profileId,
  revision,
}: {
  recovery: { raw: string | null; canRestore: boolean; username: string };
  profileId: string;
  revision: number;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function downloadBackup() {
    if (recovery.raw === null) return;
    const url = URL.createObjectURL(new Blob([recovery.raw], { type: "application/json" }));
    const anchor = Object.assign(document.createElement("a"), {
      href: url,
      download: "linkeh-draft-backup.json",
    });
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function restore() {
    if (
      !window.confirm(
        "Replace the damaged draft with your published page? Any draft-only changes will be lost. Download a backup first if you want to keep them.",
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      const result = await restorePublishedDraft(profileId, revision);
      if (!result.ok) setError(result.error);
      else window.location.reload();
    } catch {
      setError("Couldn’t restore your draft. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function importBackup(file?: File) {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      if (file.size > 8 * 1024 * 1024) throw new Error("Choose a JSON file smaller than 8 MB.");
      let document: unknown;
      try {
        document = JSON.parse(await file.text());
      } catch {
        throw new Error("This file isn’t valid JSON. Choose a Linkeh profile export.");
      }
      const checked = await validateImportedProfile(document);
      if (!checked.ok) throw new Error(checked.error);
      if (
        !window.confirm(
          "Replace the damaged draft with this backup? Download the current draft first if you want to keep it.",
        )
      )
        return;
      const saved = await saveProfile({
        profileId,
        username: recovery.username,
        document: checked.document,
        revision,
      });
      if (!saved.ok) throw new Error(saved.error);
      window.location.reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn’t import that backup.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-2xl p-6 sm:p-10">
      <p className="text-sm text-muted-foreground">Your profile</p>
      <h1 className="mt-3 text-3xl font-medium tracking-[-.05em]">Recover your draft</h1>
      <p className="mt-4 text-sm leading-6 text-muted-foreground">
        {recovery.raw === null
          ? "We couldn’t find your draft. It hasn’t been replaced with an empty page."
          : "We couldn’t read your saved draft. It hasn’t been replaced with an empty page."}
        {recovery.canRestore && " Your published page is still available."}
      </p>
      <div className="mt-7 flex flex-wrap gap-3">
        {recovery.raw !== null && (
          <>
            <Button
              variant="secondary"
              type="button"
              onClick={downloadBackup}
              className="rounded-full border border-line px-5 py-3 text-sm font-medium"
            >
              Download draft backup
            </Button>
            <label className="cursor-pointer rounded-full border border-line px-5 py-3 text-sm font-medium focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink">
              Import a backup
              <input
                type="file"
                accept="application/json,.json"
                disabled={busy}
                className="sr-only"
                onChange={(event) => {
                  const input = event.currentTarget;
                  void importBackup(input.files?.[0]).finally(() => {
                    input.value = "";
                  });
                }}
              />
            </label>
          </>
        )}
        {recovery.canRestore && (
          <Button
            type="button"
            disabled={busy}
            onClick={() => void restore()}
            className="rounded-full bg-accent px-5 py-3 text-sm font-medium text-accent-contrast disabled:opacity-50"
          >
            {busy ? "Restoring…" : "Restore published page"}
          </Button>
        )}
      </div>
      {recovery.raw !== null && (
        <p className="mt-4 text-xs leading-5 text-muted-foreground">
          Restoring or importing replaces the damaged draft. Download it first to preserve its
          contents.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-4 text-sm text-danger">
          {error}
        </p>
      )}
      <Link
        href="/dashboard"
        className="mt-6 inline-flex min-h-11 items-center text-sm text-muted-foreground underline underline-offset-4"
      >
        Back to your studio
      </Link>
    </main>
  );
}
