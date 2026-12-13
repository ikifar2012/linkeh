"use client";

import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";
import { CopyLink } from "@/components/copy-link";
import { creatorAddress } from "@/lib/profile/address";
import { useUnsavedChangesWarning } from "../use-unsaved-changes-warning";
import { useState } from "react";
import { saveLinkehAddress } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function LinkehAddress({
  profileId,
  username,
  publishedUsername,
  revision,
  baseDomain,
  origin,
  active,
}: {
  profileId: string;
  username: string;
  publishedUsername: string | null;
  revision: number;
  baseDomain: string;
  origin: string;
  active: boolean;
}) {
  const [name, setName] = useState(username);
  const [savedName, setSavedName] = useState(username);
  const [savedRevision, setSavedRevision] = useState(revision);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState(false);
  useUnsavedChangesWarning(name !== savedName);
  const live =
    active && publishedUsername ? creatorAddress(publishedUsername, baseDomain, origin) : null;
  return (
    <section className="flex min-w-0 flex-col rounded-2xl border border-line bg-surface p-4 sm:p-6">
      <div className="flex items-center gap-3">
        <span className="text-3xl">
          <BrandMark />
        </span>
        <h2 className="text-sm font-semibold">Linkeh address</h2>
        <span
          className={`ml-auto rounded-full px-2.5 py-1 text-xs ${live ? "bg-success/10 text-success" : "bg-surface-raised text-muted-foreground"}`}
        >
          {live ? "Live" : active ? "Draft" : "Paused"}
        </span>
      </div>
      <p className="mt-5 break-all text-xl font-semibold tracking-tight">
        {live ? (
          <a href={live} target="_blank" rel="noopener noreferrer" className="hover:underline">
            {publishedUsername}.{baseDomain}
          </a>
        ) : (
          `${savedName}.${baseDomain}`
        )}
      </p>
      <p className="mt-2 mb-5 break-words text-sm leading-6 text-muted-foreground">
        {live && savedName !== publishedUsername
          ? `Your draft uses ${savedName}.${baseDomain}. Publish to switch addresses.`
          : live
            ? "This address stays available when you connect your own domain."
            : active
              ? "Publish your page to activate this address."
              : "Your page is currently paused."}
      </p>
      {!editing ? (
        <div className="mt-auto flex flex-wrap items-center gap-2">
          {live && <CopyLink compact url={live} />}
          <Button
            variant="secondary"
            onClick={() => {
              setEditing(true);
              setNotice("");
              setError("");
            }}
          >
            Edit address
          </Button>
        </div>
      ) : (
        <>
          <form
            className="grid gap-3"
            onSubmit={async (event) => {
              event.preventDefault();
              setBusy(true);
              setError("");
              setNotice("");
              try {
                const result = await saveLinkehAddress(name, savedRevision, profileId);
                if (!result.ok) {
                  setError(result.error);
                  return;
                }
                setName(result.username);
                setSavedName(result.username);
                setSavedRevision(result.revision);
                setEditing(false);
                setNotice("Address saved to your draft. Publish your page to make it live.");
              } catch {
                setError("Couldn’t save your address. Please try again.");
              } finally {
                setBusy(false);
              }
            }}
          >
            <div className="flex min-w-0 flex-1 items-center rounded-lg border border-line bg-canvas focus-within:border-ink">
              <label htmlFor="domain-username" className="sr-only">
                Linkeh subdomain
              </label>
              <Input
                id="domain-username"
                required
                minLength={3}
                maxLength={30}
                autoFocus
                pattern="[a-z0-9]([a-z0-9\-]*[a-z0-9])?"
                autoCapitalize="none"
                autoCorrect="off"
                autoComplete="off"
                data-lpignore="true"
                spellCheck={false}
                value={name}
                onChange={(event) =>
                  setName(event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))
                }
                className="min-h-11 min-w-0 flex-1 rounded-l-lg !border-0 !bg-transparent px-3 text-base outline-none"
              />
              <span className="shrink-0 pr-3 text-sm text-muted-foreground">.{baseDomain}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={() => {
                  setEditing(false);
                  setName(savedName);
                  setError("");
                }}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={busy || name === savedName}>
                {busy ? "Saving…" : "Save address"}
              </Button>
            </div>
          </form>
          <p className="mt-3 text-xs leading-5 text-muted-foreground">
            Changing a published address stops the old subdomain from working. Availability is
            checked again when you publish.
          </p>
        </>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="mt-3 text-sm text-success">
          {notice}
        </p>
      )}
      {!editing && savedName !== publishedUsername && (
        <Link
          href="/dashboard/profile"
          className="mt-4 inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4"
        >
          Review and publish page
        </Link>
      )}
    </section>
  );
}
