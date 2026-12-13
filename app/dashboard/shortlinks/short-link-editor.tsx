"use client";

import { useEffect, useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
  DialogClose,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CopyLink } from "@/components/copy-link";
import { Link2Icon } from "@/components/animated-icons/link-2";
import { useUnsavedChangesWarning } from "../use-unsaved-changes-warning";
import { saveShortLink } from "./actions";

type LinkRecord = {
  id: string;
  title: string;
  destination: string;
  slug: string;
  updatedAt: number;
};

export function ShortLinkEditor({
  profileId,
  hostname,
  link,
}: {
  profileId: string;
  hostname?: string;
  link?: LinkRecord;
}) {
  const [open, setOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState(false);
  const [discard, setDiscard] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!open || !viewport) return;
    const fit = () => {
      const popup = sheet.current;
      if (!popup) return;
      popup.style.setProperty("--visible-height", viewport.height + "px");
      popup.style.setProperty("--visible-top", viewport.offsetTop + "px");
    };
    fit();
    viewport.addEventListener("resize", fit);
    viewport.addEventListener("scroll", fit);
    return () => {
      viewport.removeEventListener("resize", fit);
      viewport.removeEventListener("scroll", fit);
    };
  }, [open]);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        if (!next && dirty) {
          setDiscard(true);
          return;
        }
        setOpen(next);
        setDiscard(false);
      }}
    >
      <DialogTrigger
        render={<Button className="max-sm:!px-3" variant={link ? "secondary" : "primary"} />}
        aria-label={link ? `Edit /${link.slug}` : "New short link"}
      >
        <Link2Icon size={16} aria-hidden="true" />
        {link ? (
          "Edit"
        ) : (
          <>
            <span className="sm:hidden">New link</span>
            <span className="hidden sm:inline">New short link</span>
          </>
        )}
      </DialogTrigger>
      <DialogContent
        ref={sheet}
        initialFocus={() =>
          window.matchMedia("(max-width: 639px)").matches ? sheet.current : input.current
        }
        className="studio-shell short-link-sheet max-w-lg"
      >
        {open && (
          <LinkForm
            {...{ profileId, hostname, link, discard, pending, setPending, setDirty }}
            input={input}
            resume={() => setDiscard(false)}
            close={() => {
              setDirty(false);
              setDiscard(false);
              setOpen(false);
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function LinkForm({
  profileId,
  hostname,
  link,
  input,
  pending,
  setPending,
  setDirty,
  discard,
  resume,
  close,
}: {
  profileId: string;
  hostname?: string;
  link?: LinkRecord;
  input: React.RefObject<HTMLInputElement | null>;
  pending: boolean;
  setPending: (value: boolean) => void;
  setDirty: (value: boolean) => void;
  discard: boolean;
  resume: () => void;
  close: () => void;
}) {
  const [original] = useState(link);
  const [ownerPage] = useState(profileId);
  const [destination, setDestination] = useState(original?.destination ?? "");
  const [title, setTitle] = useState(original?.title ?? "");
  const [slug, setSlug] = useState(original?.slug ?? "");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<{ url: string | null } | null>(null);
  const changed =
    destination !== (original?.destination ?? "") ||
    title !== (original?.title ?? "") ||
    slug !== (original?.slug ?? "");
  useEffect(() => setDirty(changed && !saved), [changed, saved, setDirty]);
  useUnsavedChangesWarning(changed && !saved);
  let target = "";
  try {
    const url = new URL(destination);
    if (["http:", "https:"].includes(url.protocol)) target = url.hostname;
  } catch {}
  const suggestion = (title.trim() || target.replace(/^www\./, ""))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 40)
    .replace(/^-|-$/g, "");
  const address = hostname ? `https://${hostname}/${slug || "your-link"}` : `/${slug}`;
  if (saved)
    return (
      <div className="grid gap-4 p-6" role="status">
        <DialogTitle className="text-xl font-semibold">
          {original ? "Changes saved" : "Ready to share"}
        </DialogTitle>
        <DialogDescription className="break-all text-sm text-muted-foreground">
          {destination}
        </DialogDescription>
        {saved.url && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-canvas p-3">
            <span className="min-w-0 break-all text-sm">{saved.url}</span>
            <CopyLink url={saved.url} />
          </div>
        )}
        <DialogClose render={<Button />}>Done</DialogClose>
      </div>
    );
  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onKeyDown={(event) => {
        if (
          event.key === "Enter" &&
          (event.metaKey || event.ctrlKey) &&
          !event.nativeEvent.isComposing &&
          !discard &&
          !pending &&
          changed
        ) {
          event.preventDefault();
          event.currentTarget.requestSubmit();
        }
      }}
      onSubmit={async (event) => {
        event.preventDefault();
        if (pending || discard) return;
        const data = new FormData(event.currentTarget);
        setPending(true);
        setError("");
        try {
          const result = await saveShortLink(data);
          if (result.error !== undefined) {
            setError(result.error);
            return;
          }
          setDirty(false);
          setSaved({ url: result.url ?? (hostname ? address : null) });
        } catch {
          setError("We couldn’t confirm the save. Check your connection and try again.");
        } finally {
          setPending(false);
        }
      }}
    >
      <header className="shrink-0 border-b border-line p-4 sm:p-5">
        <DialogTitle className="text-xl font-semibold tracking-tight">
          {original ? "Edit short link" : "New short link"}
        </DialogTitle>
        <DialogDescription className="mt-1 text-sm text-muted-foreground max-sm:sr-only">
          {original
            ? "Your shared address stays the same."
            : "Choose an address people can remember."}
        </DialogDescription>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5">
        <input type="hidden" name="profileId" value={ownerPage} />
        {original && (
          <>
            <input type="hidden" name="id" value={original.id} />
            <input type="hidden" name="version" value={original.updatedAt} />
          </>
        )}
        <fieldset
          disabled={pending || discard}
          className="grid min-w-0 gap-4 text-sm"
          onChange={() => {
            setError("");
          }}
        >
          <label className="grid min-w-0 gap-2">
            Destination
            <Input
              ref={input}
              type="url"
              autoCapitalize="none"
              spellCheck={false}
              inputMode="url"
              required
              maxLength={2048}
              name="destination"
              value={destination}
              placeholder="https://example.com/article"
              onChange={(e) => setDestination(e.target.value)}
              onBlur={() => {
                const raw = destination.trim();
                if (/^[\w-]+(?:\.[\w-]+)+(?:[/?#]|$)/.test(raw)) setDestination("https://" + raw);
              }}
            />
          </label>
          {!original && (
            <div className="grid min-w-0 gap-2">
              <label className="grid gap-2">
                Link ending
                <Input
                  name="slug"
                  required
                  minLength={3}
                  maxLength={40}
                  autoCapitalize="none"
                  spellCheck={false}
                  pattern="[a-z0-9][a-z0-9\-]{1,38}[a-z0-9]"
                  title="Use 3–40 letters, numbers or hyphens. Start and end with a letter or number."
                  placeholder="summer"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value.toLowerCase())}
                />
              </label>
              {suggestion.length >= 3 && suggestion !== slug ? (
                <button
                  type="button"
                  className="min-h-10 break-all text-left text-xs font-medium text-accent"
                  onClick={() => {
                    setError("");
                    setSlug(suggestion);
                  }}
                >
                  Use /{suggestion}
                </button>
              ) : (
                <p className="text-xs text-muted-foreground">3–40 letters, numbers or hyphens</p>
              )}
            </div>
          )}
          <div className="grid gap-1 rounded-xl border border-line bg-canvas p-3 sm:p-4">
            <span className="break-all font-medium text-accent">{address}</span>
            <span className="break-all text-xs text-muted-foreground">
              {target ? `Redirects to ${target}` : "Enter a destination to preview the redirect"}
            </span>
          </div>
          <label className="grid gap-2">
            Private title (optional)
            <Input
              name="title"
              maxLength={100}
              placeholder={target || "Summer campaign"}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
        </fieldset>
      </div>
      <footer className="grid shrink-0 gap-3 border-t border-line p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        {discard ? (
          <>
            <p role="alert" className="text-sm">
              Discard your unsaved edits?
            </p>
            <div className="flex flex-wrap justify-end gap-2 max-sm:[&>button]:flex-1 max-sm:[&>button]:px-2">
              <Button type="button" variant="secondary" onClick={resume}>
                Keep editing
              </Button>
              <Button type="button" variant="ghost" className="text-danger" onClick={close}>
                Discard
              </Button>
            </div>
          </>
        ) : (
          <div className="flex flex-wrap justify-end gap-2 max-sm:[&>button]:flex-1 max-sm:[&>button]:px-2">
            <DialogClose disabled={pending} render={<Button type="button" variant="ghost" />}>
              Cancel
            </DialogClose>
            <Button
              type="submit"
              aria-keyshortcuts="Meta+Enter Control+Enter"
              title="Save (⌘Enter / Ctrl+Enter)"
              disabled={pending || !changed}
            >
              {pending ? "Saving…" : original ? "Save changes" : "Create link"}
            </Button>
          </div>
        )}
      </footer>
    </form>
  );
}
