"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";

export function ShortLinkEnding({ hostname }: { hostname?: string }) {
  const [ending, setEnding] = useState("");

  return (
    <div className="grid gap-1.5">
      <label htmlFor="short-link-ending" className="text-sm font-medium">
        Link ending
      </label>
      <p id="short-link-ending-hint" className="text-xs leading-5 text-muted-foreground">
        Choose 3–40 letters, numbers or hyphens; start and end with a letter or number.
      </p>
      <span className="short-link-ending flex min-w-0 items-center rounded-lg border border-line bg-canvas">
        <span aria-hidden="true" className="shrink-0 pl-3 text-sm text-muted-foreground">
          /
        </span>
        <Input
          id="short-link-ending"
          name="slug"
          required
          minLength={3}
          maxLength={40}
          pattern="[A-Za-z0-9][A-Za-z0-9-]{1,38}[A-Za-z0-9]"
          title="Use 3–40 letters, numbers or hyphens, starting and ending with a letter or number."
          placeholder="e.g. latest-video"
          aria-describedby={
            hostname ? "short-link-ending-hint short-link-preview" : "short-link-ending-hint"
          }
          value={ending}
          onChange={(event) => setEnding(event.target.value)}
          className="min-h-11 min-w-0 flex-1 border-0 bg-transparent px-2 text-base"
        />
      </span>
      {hostname && (
        <p id="short-link-preview" className="break-all text-xs leading-5 text-muted-foreground">
          Short link: {hostname}/
          <span className="text-ink">{ending.toLowerCase() || "your-ending"}</span>
        </p>
      )}
    </div>
  );
}
