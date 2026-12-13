"use client";

import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useUnsavedChangesWarning } from "../use-unsaved-changes-warning";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from "@/components/ui/dialog";
import ArrowLeft from "lucide-react/icons/arrow-left";
import ArrowRight from "lucide-react/icons/arrow-right";
import Check from "lucide-react/icons/check";
import Eye from "lucide-react/icons/eye";
import ImagePlus from "lucide-react/icons/image-plus";
import X from "lucide-react/icons/x";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PublicProfile } from "@/components/public-profile";
import { ThemePicker } from "@/components/theme-picker";
import { CopyLink } from "@/components/copy-link";
import { LinktreeImportDialog, type ImportedSelection } from "@/components/linktree-import-dialog";
import { ProfileJsonHelp } from "@/components/profile-json-help";
import { optimizeImageForUpload } from "@/lib/client/image-optimizer";
import {
  PROFILE_SIZE_ERROR,
  profileExceedsWriteLimit,
  type ProfileDocument,
} from "@/lib/profile/schema";
import { validateUsername } from "@/lib/username";
import { normalizeWebAddress, webLinkSchema } from "@/lib/profile/url";
import { useLinkTitle } from "@/lib/client/use-link-title";
import { creatorAddress } from "@/lib/profile/address";
import { publishProfile, saveProfile, validateImportedProfile } from "./actions";

export default function Onboarding({
  initial,
  suggestedUsername,
  baseDomain,
}: {
  initial: { profileId: string | null; document: ProfileDocument; revision: number };
  suggestedUsername: string;
  baseDomain: string;
}) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [keyboard, setKeyboard] = useState(false);
  const keyboardInput = useRef(false);
  const moved = useRef(false);
  function advance(next: 1 | 2 | 3) {
    moved.current = true;
    setKeyboard(keyboardInput.current);
    setStep(next);
  }
  const stage = useRef<HTMLElement>(null);

  const [username, setUsername] = useState(suggestedUsername);
  const [document, setDocument] = useState<ProfileDocument>(() => ({
    ...initial.document,
    profile: { ...initial.document.profile, displayName: "" },
  }));
  const [profileId, setProfileId] = useState(initial.profileId);
  const [revision, setRevision] = useState(initial.revision);
  const [linkTitle, setLinkTitle] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const titleStatus = useLinkTitle(linkUrl, linkTitle, setLinkTitle);
  const [busy, setBusy] = useState<"continue" | "upload" | "draft" | "publish" | "import" | null>(
    null,
  );
  const [error, setError] = useState("");
  const [publishedUrl, setPublishedUrl] = useState("");
  const [savedSnapshot, setSavedSnapshot] = useState(() =>
    JSON.stringify({
      username: suggestedUsername,
      document: { ...initial.document, profile: { ...initial.document.profile, displayName: "" } },
      linkTitle: "",
      linkUrl: "",
    }),
  );
  const leavingAfterSave = useRef(false);
  const hasUnsavedChanges =
    JSON.stringify({ username, document, linkTitle, linkUrl }) !== savedSnapshot;

  useUnsavedChangesWarning(hasUnsavedChanges && !publishedUrl, leavingAfterSave);

  async function continueToLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!document.profile.displayName.trim()) {
      setError("Add the name you’d like people to see.");
      return;
    }
    const address = validateUsername(username);
    if (!address.ok) {
      setError(address.error);
      return;
    }
    if (step === 1) {
      advance(2);
      return;
    }
    setBusy("continue");
    try {
      const result = await saveProfile({ profileId, username, document, revision });
      if (!result.ok) setError(result.error);
      else {
        setProfileId(result.profileId);
        setRevision(result.revision);
        setSavedSnapshot(JSON.stringify({ username, document, linkTitle: "", linkUrl: "" }));
        advance(3);
      }
    } catch {
      setError("Couldn’t save your page. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  function importLinktree(selection: ImportedSelection): string | null {
    if (!selection.blocks.length && !selection.profile)
      return "Select at least one item to import.";
    const next = {
      ...document,
      profile: { ...document.profile, ...selection.profile },
      blocks: [...document.blocks, ...selection.blocks],
    };
    if (profileExceedsWriteLimit(next)) return PROFILE_SIZE_ERROR;
    setDocument(next);
    setError("");
    return null;
  }

  async function importJson(file?: File) {
    if (!file) return;
    setBusy("import");
    setError("");
    try {
      if (file.size > 8 * 1024 * 1024) throw new Error("Choose a JSON file smaller than 8 MB.");
      let parsed: unknown;
      try {
        parsed = JSON.parse(await file.text());
      } catch {
        throw new Error("This file isn’t valid JSON. Choose a Linkeh profile file.");
      }
      const checked = await validateImportedProfile(parsed);
      if (!checked.ok) throw new Error(checked.error);
      if (
        window.confirm(
          "Replace the page you’re creating with this file? Your current unsaved page content will be replaced.",
        )
      ) {
        setDocument(checked.document);
        setLinkTitle("");
        setLinkUrl("");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn’t import your file.");
    } finally {
      setBusy(null);
    }
  }

  async function uploadAvatar(file?: File) {
    if (!file) return;
    setBusy("upload");
    setError("");
    try {
      const optimized = await optimizeImageForUpload(file);
      const form = new FormData();
      form.set("file", optimized);
      const response = await fetch("/api/assets", { method: "POST", body: form });
      const result = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !result.url)
        throw new Error(result.error ?? "Could not upload your photo.");
      setDocument((current) => ({
        ...current,
        profile: { ...current.profile, avatar: result.url! },
      }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not upload your photo.");
    } finally {
      setBusy(null);
    }
  }

  async function finish(publish: boolean) {
    setError("");
    const normalizedUrl = normalizeWebAddress(linkUrl);
    if (normalizedUrl !== linkUrl) setLinkUrl(normalizedUrl);
    if (Boolean(linkTitle.trim()) !== Boolean(normalizedUrl)) {
      setError("Add both a title and a URL, or leave both fields empty.");
      return;
    }
    if (normalizedUrl) {
      const link = webLinkSchema.safeParse(normalizedUrl);
      if (!link.success) {
        setError("Enter a full link beginning with https:// or http://.");
        return;
      }
    }
    const nextDocument: ProfileDocument = {
      ...document,
      blocks: normalizedUrl
        ? [
            {
              id: `block_${crypto.randomUUID()}`,
              type: "link",
              enabled: true,
              data: { title: linkTitle.trim(), url: normalizedUrl },
              style: {},
            },
            ...document.blocks,
          ]
        : document.blocks,
    };
    setBusy(publish ? "publish" : "draft");
    try {
      const saved = await saveProfile({ profileId, username, document: nextDocument, revision });
      if (!saved.ok) throw new Error(saved.error);
      setRevision(saved.revision);
      setDocument(nextDocument);
      setLinkTitle("");
      setLinkUrl("");
      setSavedSnapshot(
        JSON.stringify({ username, document: nextDocument, linkTitle: "", linkUrl: "" }),
      );
      if (!publish) {
        leavingAfterSave.current = true;
        window.location.assign("/dashboard/profile");
        return;
      }
      const result = await publishProfile(saved.profileId, saved.revision);
      if (!result.ok) throw new Error(result.error);
      leavingAfterSave.current = true;
      setPublishedUrl(creatorAddress(username, baseDomain, window.location.origin));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save your page.");
    } finally {
      setBusy(null);
    }
  }

  useEffect(() => {
    if (!moved.current && !publishedUrl) return;
    window.scrollTo({ top: 0, behavior: "instant" });
    stage.current?.querySelector("h1")?.focus({ preventScroll: true });
  }, [step, publishedUrl]);
  if (publishedUrl)
    return (
      <main
        ref={stage}
        className={`page-first-run onboarding-complete ${keyboard ? "" : "setup-enter"} mx-auto flex min-h-[80svh] max-w-3xl flex-col items-center justify-center px-6 py-16 text-center`}
      >
        <div className="onboarding-success-icon grid size-16 place-items-center rounded-full border border-accent/25 bg-accent/10 text-accent">
          <Check size={28} aria-hidden="true" />
        </div>
        <p className="mt-8 text-sm text-muted-foreground">Your page is live</p>
        <h1
          tabIndex={-1}
          className="mt-3 text-4xl font-semibold tracking-[-.05em] sm:text-6xl outline-none"
        >
          Look what you made.
        </h1>
        <p className="mt-4 max-w-md text-base leading-7 text-muted-foreground">
          Your little corner of the internet is ready to share.
        </p>
        <a
          href={publishedUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-8 max-w-full break-all text-lg font-medium underline decoration-accent/40 underline-offset-4"
        >
          {publishedUrl.replace(/^https?:\/\//, "")}
        </a>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <CopyLink url={publishedUrl} />
          <Link
            href="/dashboard/profile"
            className="rounded-full border border-line px-5 py-3 text-sm font-medium hover:bg-surface-raised"
          >
            Continue editing
          </Link>
        </div>
        <div className="mt-8 w-full max-w-md rounded-xl border border-line bg-surface px-5 py-4 text-left">
          <p className="text-sm font-medium">Have your own domain?</p>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            You can connect it whenever you’re ready from Domains in your dashboard.
          </p>
          <Link
            href="/dashboard/domains"
            className="mt-3 inline-block text-sm font-medium underline underline-offset-4"
          >
            Explore domains →
          </Link>
        </div>
        <div className="mt-4 max-w-md rounded-xl border border-line bg-surface px-5 py-4 text-left">
          <p className="text-sm font-medium">Keep your page yours</p>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            Add a second passkey for another way to sign in. Your verified email is also available
            for recovery.
          </p>
          <Link
            href="/dashboard/settings#passkeys"
            className="mt-3 inline-block text-sm font-medium text-ink underline decoration-white/30 underline-offset-4"
          >
            Manage passkeys →
          </Link>
        </div>
        {error && (
          <p role="alert" className="mt-4 text-sm text-danger">
            {error}
          </p>
        )}
      </main>
    );

  const preview = (
    <PublicProfile
      preview
      marketingHref="#"
      profile={{
        username,
        publishedAt: null,
        analyticsEnabled: false,
        document: {
          ...document,
          profile: {
            ...document.profile,
            displayName: document.profile.displayName || "Your name",
          },
          blocks:
            linkTitle.trim() && linkUrl.trim()
              ? [
                  {
                    id: "preview_link",
                    type: "link",
                    enabled: true,
                    data: { title: linkTitle, url: linkUrl },
                    style: {},
                  },
                  ...document.blocks,
                ]
              : document.blocks,
        },
      }}
    />
  );

  return (
    <Dialog>
      <main
        ref={stage}
        onKeyDown={() => {
          keyboardInput.current = true;
        }}
        onPointerDown={() => {
          keyboardInput.current = false;
        }}
        className="page-first-run mx-auto min-h-svh w-full max-w-6xl px-5 pb-10 sm:px-8"
      >
        <div className="onboarding-header mb-5 flex items-center justify-between gap-2 py-4 sm:mb-10 sm:py-6">
          <Link
            href="/dashboard"
            className="inline-flex min-h-11 items-center gap-2 text-xl font-semibold tracking-tight"
          >
            <BrandMark />
            linkeh.
          </Link>
          <div className="flex items-center gap-4">
            <DialogTrigger
              render={<Button variant="secondary" />}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium hover:bg-surface-raised lg:hidden"
            >
              <Eye size={16} aria-hidden="true" /> Preview
            </DialogTrigger>
            <span className="text-sm tabular-nums text-muted-foreground">{step} / 3</span>
          </div>
        </div>
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_350px] lg:gap-10">
          <section className="min-w-0 max-w-xl">
            <div aria-label="Page setup" className="mb-6 flex gap-2">
              {["Address", "Style", "First link"].map((label, index) => (
                <span
                  key={label}
                  aria-current={step === index + 1 ? "step" : undefined}
                  className={`flex-1 border-t-2 pt-2 text-xs font-medium ${step >= index + 1 ? "border-accent text-accent" : "border-line text-muted-foreground"}`}
                >
                  {label}
                </span>
              ))}
            </div>
            <p role="status" className="sr-only">
              {busy === "upload"
                ? "Uploading your photo."
                : busy === "publish"
                  ? "Publishing your page."
                  : busy
                    ? "Saving your draft."
                    : ""}
            </p>
            {step !== 3 ? (
              <form
                key={step}
                className={keyboard ? "" : "setup-enter"}
                onSubmit={(event) => void continueToLink(event)}
                aria-busy={busy !== null}
              >
                <fieldset disabled={busy !== null} className="min-w-0 border-0 p-0">
                  {step === 1 ? (
                    <>
                      <h1
                        tabIndex={-1}
                        className="outline-none mt-3 text-4xl font-semibold tracking-[-.05em] sm:text-5xl"
                      >
                        Make it yours.
                      </h1>
                      <p className="mt-4 max-w-md text-base leading-7 text-muted-foreground">
                        Choose the name people will see and the address you’ll share.
                      </p>
                      <details className="design-option">
                        <summary>Import an existing page</summary>
                        <p className="mt-1 text-sm leading-6 text-muted-foreground">
                          Start from a Linktree, or create a page file with an AI agent. You can
                          also start from scratch below.
                        </p>
                        <div className="mt-3 flex flex-wrap items-center gap-3">
                          <LinktreeImportDialog
                            existing={document.blocks}
                            disabled={busy !== null}
                            onImport={importLinktree}
                          />
                          <label className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-line px-3 text-sm font-medium hover:bg-surface-raised">
                            {busy === "import" ? "Checking file…" : "Import page file"}
                            <input
                              type="file"
                              accept="application/json,.json"
                              className="sr-only"
                              disabled={busy !== null}
                              onChange={(event) => {
                                const input = event.currentTarget;
                                void importJson(input.files?.[0]).finally(() => {
                                  input.value = "";
                                });
                              }}
                            />
                          </label>
                        </div>
                        <ProfileJsonHelp importLabel="Import page file" />
                      </details>
                      <div className="mt-6 space-y-3">
                        <label className="setup-field">
                          <span>Public display name</span>
                          <Input
                            required
                            maxLength={80}
                            autoComplete="nickname"
                            placeholder="Your name or brand"
                            value={document.profile.displayName}
                            onChange={(event) =>
                              setDocument((current) => ({
                                ...current,
                                profile: { ...current.profile, displayName: event.target.value },
                              }))
                            }
                          />
                        </label>
                        <div className="grid gap-2 text-sm font-medium">
                          <label className="setup-field">
                            <span>Your Linkeh address</span>
                            <span className="flex min-w-0 items-center gap-2">
                              <Input
                                id="onboarding-username"
                                className="min-w-0 flex-1"
                                required
                                minLength={3}
                                maxLength={30}
                                autoCapitalize="none"
                                autoComplete="off"
                                spellCheck={false}
                                value={username}
                                onChange={(event) =>
                                  setUsername(
                                    event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""),
                                  )
                                }
                                placeholder="yourname"
                              />
                              <span
                                aria-hidden="true"
                                className="shrink-0 border-l border-line pl-3 text-sm text-muted-foreground"
                              >
                                .{baseDomain}
                              </span>
                            </span>
                          </label>
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <Button
                        variant="ghost"
                        type="button"
                        onClick={() => {
                          setError("");
                          advance(1);
                        }}
                      >
                        <ArrowLeft size={16} aria-hidden="true" />
                        Back
                      </Button>
                      <h1
                        tabIndex={-1}
                        className="mt-3 text-4xl font-semibold tracking-[-.05em] outline-none sm:text-5xl"
                      >
                        Find your look.
                      </h1>
                      <p className="mt-3 text-sm leading-6 text-muted-foreground">
                        Try a theme, add a portrait or write a few words. You can change any of
                        these later.
                      </p>
                      <div className="mt-6 grid gap-5">
                        <label className="setup-field">
                          <span>Bio · Optional</span>
                          <Textarea
                            className="editor-input resize-y"
                            rows={3}
                            maxLength={500}
                            value={document.profile.bio}
                            onChange={(event) =>
                              setDocument((current) => ({
                                ...current,
                                profile: { ...current.profile, bio: event.target.value },
                              }))
                            }
                            placeholder="A few words about you and what you share"
                          />
                        </label>
                        <div className="flex flex-wrap items-center gap-3">
                          <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-line px-4 py-2.5 text-sm focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink hover:bg-surface-raised">
                            <ImagePlus size={16} aria-hidden="true" />
                            {busy === "upload"
                              ? "Uploading photo…"
                              : document.profile.avatar
                                ? "Change photo"
                                : "Add a photo"}
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                              className="sr-only"
                              disabled={busy !== null}
                              onChange={(event) => {
                                const input = event.currentTarget;
                                void uploadAvatar(input.files?.[0]).finally(() => {
                                  input.value = "";
                                });
                              }}
                            />
                          </label>
                          {document.profile.avatar && (
                            <Button
                              variant="destructive-ghost"
                              type="button"
                              onClick={() =>
                                setDocument((current) => ({
                                  ...current,
                                  profile: { ...current.profile, avatar: null },
                                }))
                              }
                            >
                              Remove photo
                            </Button>
                          )}
                          <span className="text-xs text-muted-foreground">Optional</span>
                        </div>
                        <div className="space-y-2">
                          <p className="text-sm font-medium">Choose a look</p>
                          <ThemePicker
                            theme={document.theme}
                            onChange={(theme) => setDocument((current) => ({ ...current, theme }))}
                          />
                        </div>
                      </div>
                    </>
                  )}
                  {error && (
                    <p role="alert" className="mt-5 text-sm text-danger">
                      {error}
                    </p>
                  )}
                  <Button
                    type="submit"
                    disabled={busy !== null}
                    className="mt-7 w-full !rounded-full sm:w-auto"
                  >
                    {busy === "continue" ? "Saving…" : "Continue"}
                    <ArrowRight size={16} className="ml-2" aria-hidden="true" />
                  </Button>
                </fieldset>
              </form>
            ) : (
              <fieldset
                disabled={busy !== null}
                aria-busy={busy !== null}
                className={`min-w-0 border-0 p-0 ${keyboard ? "" : "setup-enter"}`}
              >
                <Button
                  variant="ghost"
                  type="button"
                  onClick={() => {
                    advance(2);
                    setError("");
                  }}
                  className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-ink"
                >
                  <ArrowLeft size={16} aria-hidden="true" />
                  Back
                </Button>
                <h1
                  tabIndex={-1}
                  className="outline-none mt-5 text-4xl font-semibold tracking-[-.05em] sm:text-5xl"
                >
                  Where should visitors go?
                </h1>
                <p className="mt-4 max-w-md text-base leading-7 text-muted-foreground">
                  Paste a URL to look up its title, or leave both fields blank to skip this step.
                </p>
                <div className="mt-6 space-y-3">
                  <label className="setup-field">
                    <span>URL</span>
                    <Input
                      type="url"
                      maxLength={2048}
                      placeholder="https://example.com"
                      value={linkUrl}
                      onChange={(event) => setLinkUrl(event.target.value)}
                      onBlur={(event) => setLinkUrl(normalizeWebAddress(event.target.value))}
                    />
                  </label>
                  {titleStatus !== "idle" && (
                    <p role="status" className="text-xs text-muted-foreground">
                      {titleStatus === "checking"
                        ? "Looking for the page title…"
                        : "Couldn’t fetch the title. Enter one below."}
                    </p>
                  )}
                  <label className="setup-field">
                    <span>Link title</span>
                    <Input
                      maxLength={120}
                      placeholder="My website"
                      value={linkTitle}
                      onChange={(event) => setLinkTitle(event.target.value)}
                    />
                  </label>
                </div>
                {error && (
                  <p role="alert" className="mt-5 text-sm text-danger">
                    {error}
                  </p>
                )}
                <div className="mt-8 flex flex-wrap gap-3 max-sm:[&>button]:w-full">
                  <Button type="button" disabled={busy !== null} onClick={() => void finish(true)}>
                    {busy === "publish" ? "Publishing…" : "Publish my page"}
                    <ArrowRight size={16} className="ml-2" aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={busy !== null}
                    onClick={() => void finish(false)}
                  >
                    {busy === "draft" ? "Saving…" : "Save as draft"}
                  </Button>
                </div>
                <p className="mt-4 text-xs leading-5 text-muted-foreground">
                  Your page stays private until you publish it.
                </p>
              </fieldset>
            )}
          </section>
          <aside
            aria-label="Live page preview"
            className="setup-device mx-auto hidden w-full max-w-[350px] lg:sticky lg:top-8 lg:block"
          >
            <div className="mb-3 flex items-center justify-between px-2 text-xs text-muted-foreground">
              <span>Your page, coming to life</span>
              <span>Preview</span>
            </div>
            <div className="overflow-hidden rounded-[2rem] border border-line bg-canvas shadow-[0_18px_50px_-24px_rgba(22,34,31,.24)]">
              {preview}
            </div>
          </aside>
        </div>
        <DialogContent variant="fullscreen" className="!bg-canvas">
          <div className="flex shrink-0 items-center justify-between border-b border-line px-5 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
            <div>
              <DialogTitle className="text-sm font-medium">Your page preview</DialogTitle>
              <DialogDescription className="mt-0.5 text-xs text-muted-foreground">
                Your changes appear here as you create. Links are inactive in this preview.
              </DialogDescription>
            </div>
            <DialogClose
              render={<Button variant="secondary" className="!p-0" />}
              aria-label="Close preview"
              className="grid size-11 shrink-0 place-items-center rounded-full border border-line text-ink active:bg-surface-raised"
            >
              <X size={18} aria-hidden="true" />
            </DialogClose>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
            <div className="mx-auto max-w-[430px] overflow-clip rounded-[1.8rem] border border-line">
              {preview}
            </div>
          </div>
        </DialogContent>
      </main>
    </Dialog>
  );
}
