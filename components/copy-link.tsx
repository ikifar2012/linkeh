"use client";

import { useEffect, useState } from "react";
import { CheckIcon as Check } from "@/components/ui/check";
import { CopyIcon as Copy } from "@/components/ui/copy";
import { Button } from "@/components/ui/button";

export function CopyLink({ url, compact = false }: { url: string; compact?: boolean }) {
  const [state, setState] = useState<"idle" | "copied" | "error">("idle");

  useEffect(() => {
    if (state !== "copied") return;
    const reset = window.setTimeout(() => setState("idle"), 2000);
    return () => window.clearTimeout(reset);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setState("copied");
    } catch {
      setState("error");
    }
  }

  return (
    <div className="min-w-0">
      <Button
        type="button"
        variant={compact ? "secondary" : "primary"}
        onClick={() => void copy()}
        className={compact ? "min-w-28 gap-2 px-4 py-2 text-xs" : "gap-2"}
      >
        {state === "copied" ? (
          <Check size={15} className="pointer-events-none" aria-hidden="true" />
        ) : (
          <Copy size={15} className="pointer-events-none" aria-hidden="true" />
        )}
        {state === "copied" ? (
          "Copied"
        ) : compact ? (
          <span>
            Copy<span className="max-sm:sr-only"> link</span>
          </span>
        ) : (
          "Copy link"
        )}
      </Button>
      <p role="status" className={state === "error" ? "mt-2 text-xs text-danger" : "sr-only"}>
        {state === "copied"
          ? "Link copied."
          : state === "error"
            ? "Couldn’t copy the link. Select the address above to copy it."
            : ""}
      </p>
    </div>
  );
}
