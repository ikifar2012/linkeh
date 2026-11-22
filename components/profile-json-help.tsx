"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { profileGenerationPrompt } from "@/lib/profile/example";
import { Button } from "@/components/ui/button";

export function ProfileJsonHelp() {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">("idle");

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(profileGenerationPrompt);
      setCopyState("copied");
    } catch {
      setCopyState("error");
    }
  }

  return (
    <details className="mt-4 rounded-xl border border-line bg-surface/40">
      <summary className="cursor-pointer px-4 py-3 text-sm font-medium">
        Create a profile with Claude Code or Codex
      </summary>
      <div className="space-y-3 border-t border-line px-4 py-4">
        <p className="text-sm leading-6 text-muted">
          Copy this prompt, schema, and example into your coding agent. Give it your details and ask
          it to create a JSON file, then use Import backup to load the file.
        </p>
        <textarea
          aria-label="Profile generation prompt, JSON schema, and example"
          readOnly
          spellCheck={false}
          value={profileGenerationPrompt}
          onFocus={(event) => event.currentTarget.select()}
          className="h-56 w-full resize-y rounded-lg border border-line bg-surface-raised p-3 font-mono text-xs leading-5 text-ink"
        />
        <Button type="button" variant="secondary" onClick={() => void copyPrompt()}>
          {copyState === "copied" ? (
            <Check size={15} aria-hidden="true" />
          ) : (
            <Copy size={15} aria-hidden="true" />
          )}
          {copyState === "copied" ? "Copied" : "Copy prompt"}
        </Button>
        <p role="status" className={copyState === "error" ? "text-xs text-danger" : "sr-only"}>
          {copyState === "copied"
            ? "Prompt copied."
            : copyState === "error"
              ? "Couldn’t copy the prompt. Select the text above and copy it manually."
              : ""}
        </p>
      </div>
    </details>
  );
}
