"use client";

import { useRef, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { ArrowUpRightIcon } from "@/components/ui/arrow-up-right";
import { CheckIcon } from "@/components/ui/check";
import { CopyIcon } from "@/components/ui/copy";
import { XIcon } from "@/components/ui/x";
import { trackProfileLinkClick } from "@/components/public-profile-analytics";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

export function PromoCodeLink({
  href,
  title,
  code,
  username,
  blockId,
  trackClicks,
  children,
  style,
  className,
}: {
  href: string;
  title: string;
  code: string;
  username: string;
  blockId: string;
  trackClicks: boolean;
  children: React.ReactNode;
  style?: React.CSSProperties;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const copyButtonRef = useRef<HTMLButtonElement>(null);
  const codeInputRef = useRef<HTMLInputElement>(null);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setCopyError(false);
    } catch {
      codeInputRef.current?.focus();
      codeInputRef.current?.select();
      setCopyError(true);
    }
  }

  function openDialog() {
    setCopied(false);
    setCopyError(false);
    setOpen(true);
  }

  return (
    <>
      <button
        type="button"
        className={className}
        style={style}
        onClick={openDialog}
        aria-haspopup="dialog"
      >
        {children}
      </button>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (next) {
            setCopied(false);
            setCopyError(false);
          }
        }}
      >
        <DialogContent initialFocus={copyButtonRef} className="max-w-md p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <DialogTitle className="text-lg font-semibold tracking-tight">
                Copy your promo code
              </DialogTitle>
              <DialogDescription className="mt-1 text-sm leading-6 text-muted-foreground">
                Copy the code before continuing to {title}.
              </DialogDescription>
            </div>
            <DialogClose
              render={<Button variant="ghost" className="size-11 p-0" />}
              aria-label="Close promo code dialog"
            >
              <XIcon size={18} aria-hidden="true" />
            </DialogClose>
          </div>

          <div className="mt-5 grid gap-3">
            <input
              ref={codeInputRef}
              readOnly
              value={code}
              aria-label="Promo code"
              onFocus={(event) => event.currentTarget.select()}
              className="min-h-12 w-full select-all rounded-lg border border-line bg-canvas px-4 text-center font-mono text-lg font-semibold tracking-wide text-ink outline-none focus-visible:ring-2 focus-visible:ring-ink/30"
            />
            <Button
              ref={copyButtonRef}
              type="button"
              variant="secondary"
              onClick={copyCode}
              className="w-full"
            >
              {copied ? (
                <CheckIcon size={16} aria-hidden="true" />
              ) : (
                <CopyIcon size={16} aria-hidden="true" />
              )}
              {copied ? "Copied" : "Copy code"}
            </Button>
            {copyError && (
              <div className="grid gap-2 text-center text-sm text-danger" role="alert">
                <p>Couldn’t copy automatically. Select the code above, copy it, then confirm.</p>
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full"
                  onClick={() => {
                    setCopied(true);
                    setCopyError(false);
                  }}
                >
                  I copied the code
                </Button>
              </div>
            )}
            {copied ? (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  if (trackClicks) trackProfileLinkClick(username, blockId);
                  setOpen(false);
                }}
                className={buttonVariants("primary", "w-full")}
              >
                Continue to link <ArrowUpRightIcon size={16} aria-hidden="true" />
              </a>
            ) : (
              <Button type="button" disabled className="w-full">
                Copy code to continue
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
