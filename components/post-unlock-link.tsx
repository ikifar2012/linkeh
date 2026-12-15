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
import { sharedPost, socialPost } from "@/lib/profile/social-post";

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
  const expected = socialPost(post);
  const platform = expected?.platform;
  const missing =
    "This looks like a plain address. Use Share → Copy link on the post and paste the entire link, including anything after the question mark. If your app removes tracking, try another browser.";
  const mismatch = "That’s a different post. Open the post above and choose Share → Copy link.";

  async function verify(value: string) {
    request.current?.abort();
    request.current = null;
    setBusy(false);
    const pasted = sharedPost(value.trim());
    if (!pasted)
      return setError(
        "Paste only the link from Share → Copy link, without a caption or extra text.",
      );
    if (pasted.platform !== platform)
      return setError(
        "That link is from " +
          pasted.platform +
          ". Open the " +
          platform +
          " post above and copy its link.",
      );
    if ("id" in pasted && pasted.id !== expected?.id) return setError(mismatch);
    if (!pasted.share) return setError(missing);
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError("");
    const timeout = window.setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch("/api/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, blockId, post: pasted.share }),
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
      else if (response.status === 412) setError(missing);
      else if (response.status === 403)
        setError("Open this profile directly in your browser and try again.");
      else if (response.status === 422)
        setError(
          "We couldn’t follow that short link. Open the post in a browser, then use its Share → Copy link menu and paste the new link.",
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

  function continueToLink() {
    if (trackClicks) trackProfileLinkClick(username, blockId);
    changeOpen(false);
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
                onClick={continueToLink}
                onAuxClick={(event) => {
                  if (event.button === 1) continueToLink();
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
                    aria-invalid={!!error}
                    aria-describedby={error ? "post-error-" + blockId : undefined}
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
                  <p id={"post-error-" + blockId} role="alert" className="text-sm text-danger">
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
