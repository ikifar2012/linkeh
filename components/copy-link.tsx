"use client";

import { useState } from "react";
import Check from "lucide-react/icons/check";
import Copy from "lucide-react/icons/copy";
import { Button } from "@/components/ui/button";

export function CopyLink({ url, compact = false }: { url: string; compact?: boolean }) {
  const [state, setState] = useState<"idle" | "copied" | "error">("idle");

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
        className={compact ? "gap-2 px-4 py-2 text-xs" : "gap-2"}
      >
        {state === "copied" ? (
          <Check size={15} aria-hidden="true" />
        ) : (
          <Copy size={15} aria-hidden="true" />
        )}
        {state === "copied" ? "Copied" : "Copy link"}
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
