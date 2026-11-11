"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { ArrowLeft, ArrowRight, Check, Eye, ImagePlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PublicProfile } from "@/components/public-profile";
import { ThemePicker } from "@/components/theme-picker";
import { CopyLink } from "@/components/copy-link";
import { optimizeImageForUpload } from "@/lib/client/image-optimizer";
import { type ProfileDocument } from "@/lib/profile/schema";
import { validateUsername } from "@/lib/username";
import { normalizeWebAddress } from "@/lib/profile/url";
import { creatorAddress } from "@/lib/profile/address";
import { publishProfile, saveProfile } from "./actions";

export default function Onboarding({
  initial,
  suggestedUsername,
  baseDomain,
}: {
  initial: { document: ProfileDocument; revision: number };
  suggestedUsername: string;
  baseDomain: string;
}) {
  const [step, setStep] = useState<1 | 2>(1);
  const [username, setUsername] = useState(suggestedUsername);
  const [document, setDocument] = useState<ProfileDocument>(() => ({
    ...initial.document,
    profile: { ...initial.document.profile, displayName: "" },
  }));
  const [revision, setRevision] = useState(initial.revision);
  const [linkTitle, setLinkTitle] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [busy, setBusy] = useState<"continue" | "upload" | "draft" | "publish" | null>(null);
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

  useEffect(() => {
    if (!hasUnsavedChanges || publishedUrl) return;
    const warnBeforeLeaving = (event: BeforeUnloadEvent) => {
      if (!leavingAfterSave.current) event.preventDefault();
    };
    const warnBeforeNavigation = (event: MouseEvent) => {
      if (
        leavingAfterSave.current ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        !(event.target instanceof Element)
      )
        return;
      const link = event.target.closest("a[href]");
      if (!(link instanceof HTMLAnchorElement) || link.target || link.hasAttribute("download"))
        return;
      const destination = new URL(link.href, window.location.href);
      if (
        destination.origin !== window.location.origin ||
        (destination.pathname === window.location.pathname &&
          destination.search === window.location.search)
      )
        return;
      if (!window.confirm("You have unsaved changes. Leave without saving your draft?")) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", warnBeforeLeaving);
    window.document.addEventListener("click", warnBeforeNavigation, true);
    return () => {
      window.removeEventListener("beforeunload", warnBeforeLeaving);
      window.document.removeEventListener("click", warnBeforeNavigation, true);
    };
  }, [hasUnsavedChanges, publishedUrl]);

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
    setBusy("continue");
    try {
      const result = await saveProfile({ username, document, revision });
      if (!result.ok) setError(result.error);
      else {
        setRevision(result.revision);
        setSavedSnapshot(JSON.stringify({ username, document, linkTitle: "", linkUrl: "" }));
        setStep(2);
      }
    } catch {
      setError("Couldn’t save your page. Please try again.");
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
      try {
        const url = new URL(normalizedUrl);
        if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error();
      } catch {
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
          ]
        : [],
    };
    setBusy(publish ? "publish" : "draft");
    try {
      const saved = await saveProfile({ username, document: nextDocument, revision });
      if (!saved.ok) throw new Error(saved.error);
      setRevision(saved.revision);
      setDocument(nextDocument);
      if (!publish) {
        leavingAfterSave.current = true;
        window.location.assign("/dashboard/profile");
        return;
      }
      const result = await publishProfile(saved.revision);
      if (!result.ok) throw new Error(result.error);
      leavingAfterSave.current = true;
      setPublishedUrl(creatorAddress(username, baseDomain, window.location.origin));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save your page.");
    } finally {
      setBusy(null);
    }
  }

  if (publishedUrl)
    return (
      <main className="onboarding-complete mx-auto flex min-h-[80svh] max-w-3xl flex-col items-center justify-center px-6 py-16 text-center">
        <div className="onboarding-success-icon grid size-16 place-items-center rounded-full border border-white/20 bg-white/10">
          <Check size={28} aria-hidden="true" />
        </div>
        <p className="mt-8 text-sm text-muted">Your page is live</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-[-.05em] sm:text-6xl">
          Look what you made.
        </h1>
        <p className="mt-4 max-w-md text-base leading-7 text-muted">
          Your little corner of the internet is ready to share.
        </p>
        <a
          href={publishedUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-8 max-w-full break-all text-lg font-medium underline decoration-white/30 underline-offset-4"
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
        <div className="mt-10 max-w-md rounded-2xl border border-line bg-surface px-5 py-4 text-left">
          <p className="text-sm font-medium">Keep your page yours</p>
          <p className="mt-1 text-sm leading-6 text-muted">
            Add a backup passkey so you have another way to sign in. Linkeh doesn’t offer account
            recovery yet.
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
                ]
              : [],
        },
      }}
    />
  );

  return (
    <Dialog.Root>
      <main className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
        <div className="sticky top-0 z-20 -mx-5 mb-9 flex items-center justify-between gap-4 bg-canvas/95 px-5 py-2 sm:-mx-8 sm:px-8 lg:static lg:mx-0 lg:bg-transparent lg:p-0">
          <span className="text-sm text-muted">Make your page</span>
          <div className="flex items-center gap-4">
            <Dialog.Trigger className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium hover:bg-surface-raised lg:hidden">
              <Eye size={16} aria-hidden="true" /> Preview
            </Dialog.Trigger>
            <span className="text-sm tabular-nums text-muted">{step} / 2</span>
          </div>
        </div>
        <div className="grid items-start gap-12 lg:grid-cols-[minmax(0,1fr)_350px] lg:gap-20">
          <section className="max-w-xl">
            <p role="status" className="sr-only">
              {busy === "upload"
                ? "Uploading your photo."
                : busy === "publish"
                  ? "Publishing your page."
                  : busy
                    ? "Saving your draft."
                    : ""}
            </p>
            {step === 1 ? (
              <form onSubmit={(event) => void continueToLink(event)} aria-busy={busy !== null}>
                <fieldset disabled={busy !== null} className="min-w-0 border-0 p-0">
                  <p className="text-sm text-muted">First, the essentials</p>
                  <h1 className="mt-3 text-4xl font-semibold tracking-[-.05em] sm:text-5xl">
                    Let’s make it yours.
                  </h1>
                  <p className="mt-4 max-w-md text-base leading-7 text-muted">
                    Start with the basics. You can change everything later.
                  </p>
                  <div className="mt-9 space-y-5">
                    <label className="grid gap-2 text-sm font-medium">
                      Your name
                      <Input
                        required
                        maxLength={80}
                        autoComplete="name"
                        placeholder="What should we call you?"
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
                      <label htmlFor="onboarding-username">Your Linkeh address</label>
                      <div className="onboarding-address flex items-center rounded-xl border border-line bg-surface pr-4 focus-within:border-ink">
                        <input
                          id="onboarding-username"
                          className="min-w-0 flex-1 bg-transparent px-4 py-3 text-base outline-none"
                          required
                          minLength={3}
                          maxLength={30}
                          autoCapitalize="none"
                          autoComplete="off"
                          spellCheck={false}
                          value={username}
                          onChange={(event) =>
                            setUsername(event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))
                          }
                          placeholder="yourname"
                        />
                        <span className="text-sm text-muted">.linkeh.ca</span>
                      </div>
                    </div>
                    <label className="grid gap-2 text-sm font-medium">
                      A little about you <span className="font-normal text-muted">Optional</span>
                      <textarea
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
                        <button
                          type="button"
                          onClick={() =>
                            setDocument((current) => ({
                              ...current,
                              profile: { ...current.profile, avatar: null },
                            }))
                          }
                          className="text-sm text-muted hover:text-ink"
                        >
                          Remove photo
                        </button>
                      )}
                      <span className="text-xs text-muted">Optional</span>
                    </div>
                    <div className="space-y-2">
                      <p className="text-sm font-medium">Choose a look</p>
                      <ThemePicker
                        theme={document.theme}
                        onChange={(theme) => setDocument((current) => ({ ...current, theme }))}
                      />
                    </div>
                  </div>
                  {error && (
                    <p role="alert" className="mt-5 text-sm text-danger">
                      {error}
                    </p>
                  )}
                  <Button type="submit" disabled={busy !== null} className="mt-8">
                    {busy === "continue" ? "Saving…" : "Continue"}
                    <ArrowRight size={16} className="ml-2" aria-hidden="true" />
                  </Button>
                </fieldset>
              </form>
            ) : (
              <fieldset
                disabled={busy !== null}
                aria-busy={busy !== null}
                className="min-w-0 border-0 p-0"
              >
                <button
                  type="button"
                  onClick={() => {
                    setStep(1);
                    setError("");
                  }}
                  className="inline-flex items-center gap-2 text-sm text-muted hover:text-ink"
                >
                  <ArrowLeft size={16} aria-hidden="true" />
                  Back
                </button>
                <h1 className="mt-7 text-4xl font-semibold tracking-[-.05em] sm:text-5xl">
                  Where should people go?
                </h1>
                <p className="mt-4 max-w-md text-base leading-7 text-muted">
                  Add your first link, or skip this for now. You can add as many as you like later.
                </p>
                <div className="mt-9 space-y-5">
                  <label className="grid gap-2 text-sm font-medium">
                    Link title
                    <Input
                      maxLength={120}
                      placeholder="My website"
                      value={linkTitle}
                      onChange={(event) => setLinkTitle(event.target.value)}
                    />
                  </label>
                  <label className="grid gap-2 text-sm font-medium">
                    URL
                    <Input
                      type="url"
                      maxLength={2048}
                      placeholder="https://example.com"
                      value={linkUrl}
                      onChange={(event) => setLinkUrl(event.target.value)}
                      onBlur={(event) => setLinkUrl(normalizeWebAddress(event.target.value))}
                    />
                  </label>
                </div>
                {error && (
                  <p role="alert" className="mt-5 text-sm text-danger">
                    {error}
                  </p>
                )}
                <div className="mt-8 flex flex-wrap gap-3">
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
                <p className="mt-4 text-xs leading-5 text-muted">
                  Your page stays private until you publish it.
                </p>
              </fieldset>
            )}
          </section>
          <aside
            aria-label="Live page preview"
            className="mx-auto hidden w-full max-w-[350px] lg:sticky lg:top-8 lg:block"
          >
            <div className="mb-3 flex items-center justify-between px-2 text-xs text-muted">
              <span>Your page, coming to life</span>
              <span>Preview</span>
            </div>
            <div className="overflow-hidden rounded-[2rem] border border-white/10 bg-black shadow-[0_28px_80px_-30px_rgba(51,113,207,.3)]">
              {preview}
            </div>
          </aside>
        </div>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-40 bg-black/70" />
          <Dialog.Popup className="fixed inset-0 z-50 flex h-[100dvh] flex-col bg-canvas text-ink outline-none">
            <div className="flex shrink-0 items-center justify-between border-b border-line px-5 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
              <div>
                <Dialog.Title className="text-sm font-medium">Your page preview</Dialog.Title>
                <Dialog.Description className="mt-0.5 text-xs text-muted">
                  Your changes appear here as you create. Links are inactive in this preview.
                </Dialog.Description>
              </div>
              <Dialog.Close
                aria-label="Close preview"
                className="grid size-11 shrink-0 place-items-center rounded-full border border-line text-ink active:bg-surface-raised"
              >
                <X size={18} aria-hidden="true" />
              </Dialog.Close>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
              <div className="mx-auto max-w-[430px] overflow-hidden rounded-[1.8rem] border border-line">
                {preview}
              </div>
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </main>
    </Dialog.Root>
  );
}
