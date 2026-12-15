"use client";

import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { trackProfileLinkClick } from "@/components/public-profile-analytics";
import { ArrowUpRightIcon } from "@/components/ui/arrow-up-right";
import { Button, buttonVariants } from "@/components/ui/button";
import { CheckIcon } from "@/components/ui/check";
import { XIcon } from "@/components/ui/x";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { postPath, socialPost } from "@/lib/profile/social-post";

export function PostUnlockLink({
  post,
  username,
  blockId,
  title,
  trackClicks,
  children,
  className,
  style,
}: {
  post: string;
  username: string;
  blockId: string;
  title: string;
  trackClicks: boolean;
  children: ReactNode;
  className: string;
  style: CSSProperties;
}) {
  const [open, setOpen] = useState(false);
  const [visited, setVisited] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [href, setHref] = useState("");
  const request = useRef<AbortController | null>(null);
  const platform = socialPost(post)?.platform;
  const mismatch = "That link doesn’t match. Open the post above and copy its link again.";

  async function verify(value: string) {
    request.current?.abort();
    request.current = null;
    setBusy(false);
    const path = postPath(value);
    if (!path) return setError(mismatch);
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError("");
    const timeout = window.setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch("/api/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, blockId, post: path }),
        signal: controller.signal,
      });
      const data = await response.json();
      if (request.current !== controller) return;
      if (
        response.ok &&
        data &&
        typeof data === "object" &&
        "href" in data &&
        typeof data.href === "string" &&
        /^https:\/\//i.test(data.href)
      )
        setHref(data.href);
      else if (response.status === 429) setError("Too many attempts. Try again in a minute.");
      else if (response.status === 422)
        setError(
          "We couldn’t check that short link. Open it in a browser and paste the full post address.",
        );
      else if (response.status === 404)
        setError("This link has changed. Refresh the page and try again.");
      else if (response.status === 400) setError(mismatch);
      else setError("Couldn’t check the link. Paste it again to retry.");
    } catch {
      if (request.current === controller)
        setError("Couldn’t check the link. Check your connection and paste again.");
    } finally {
      window.clearTimeout(timeout);
      if (request.current === controller) setBusy(false);
    }
  }

  function changeOpen(next: boolean) {
    if (!next) {
      request.current?.abort();
      request.current = null;
      setBusy(false);
      setError("");
    }
    setOpen(next);
  }

  return (
    <>
      <button
        type="button"
        className={className}
        style={style}
        aria-haspopup="dialog"
        onClick={() => changeOpen(true)}
      >
        {children}
      </button>
      <Dialog open={open} onOpenChange={changeOpen}>
        <DialogContent className="max-w-md overflow-y-auto p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <DialogTitle className="text-lg font-semibold tracking-tight [overflow-wrap:anywhere]">
                {href ? "Link unlocked" : "Unlock " + title}
              </DialogTitle>
              <DialogDescription className="mt-1 text-sm leading-6 text-muted-foreground">
                {href ? (
                  "The post matches. You’re ready to continue."
                ) : (
                  <>
                    Open the {platform} post, choose <strong>Share → Copy link</strong>, then come
                    back and paste it here.
                  </>
                )}
              </DialogDescription>
            </div>
            <DialogClose
              render={<Button variant="ghost" className="size-11 p-0" />}
              aria-label="Close"
            >
              <XIcon size={18} aria-hidden="true" />
            </DialogClose>
          </div>
          <div className="mt-5 grid gap-3" aria-live="polite">
            {href ? (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants("primary", "w-full")}
                onClick={() => {
                  if (trackClicks) trackProfileLinkClick(username, blockId);
                  changeOpen(false);
                }}
              >
                <CheckIcon size={16} aria-hidden="true" />
                <span className="truncate">Continue to {title}</span>
              </a>
            ) : (
              <>
                <a
                  href={post}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setVisited(true)}
                  onAuxClick={() => setVisited(true)}
                  className={buttonVariants(visited ? "secondary" : "primary", "w-full")}
                >
                  Open {platform} post <ArrowUpRightIcon size={16} aria-hidden="true" />
                </a>
                <label className="grid gap-2 text-sm font-medium">
                  Paste the post link
                  <input
                    disabled={!visited}
                    type="text"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                    placeholder={visited ? "Paste here to unlock" : "Open the post first"}
                    className="min-h-12 min-w-0 rounded-lg border border-line bg-canvas px-3 text-base text-ink outline-none focus-visible:ring-2 focus-visible:ring-ink/30 disabled:opacity-50"
                    onPaste={(event) => {
                      event.preventDefault();
                      event.currentTarget.value = "";
                      void verify(event.clipboardData.getData("text/plain"));
                    }}
                    onChange={(event) => {
                      // Some mobile keyboards insert clipboard suggestions as one input event.
                      const value = event.currentTarget.value;
                      event.currentTarget.value = "";
                      if (value.length > 1) void verify(value);
                      else setError("Use Paste to insert the link you copied.");
                    }}
                  />
                </label>
                {busy && (
                  <p role="status" className="text-sm text-muted-foreground">
                    Checking post…
                  </p>
                )}
                {error && (
                  <p role="alert" className="text-sm text-danger">
                    {error}
                  </p>
                )}
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
