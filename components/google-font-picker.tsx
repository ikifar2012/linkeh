"use client";

import { useState } from "react";
import fonts from "@/lib/profile/google-fonts.json";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

const PAGE_SIZE = 40;

export function GoogleFontPicker({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const matches = fonts.filter((font) => font.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <div className="space-y-3 border-t border-line pt-4">
      <label htmlFor="google-font-search" className="block text-sm font-medium">
        Search Google Fonts
      </label>
      <Input
        id="google-font-search"
        type="search"
        placeholder="Search font families"
        value={query}
        disabled={disabled}
        onChange={(event) => {
          setQuery(event.target.value);
          setLimit(PAGE_SIZE);
        }}
      />
      <p className="text-xs text-muted-foreground" role="status">
        {matches.length} {matches.length === 1 ? "font" : "fonts"} found
        {value.startsWith("google:") ? ` · Selected: ${value.slice(7)}` : ""}
      </p>
      <div
        className="max-h-72 overflow-y-auto rounded-lg border border-line p-1"
        role="group"
        aria-label="Google font results"
      >
        {matches.slice(0, limit).map((font) => (
          <button
            type="button"
            key={font}
            disabled={disabled}
            aria-pressed={value === `google:${font}`}
            onClick={() => onChange(`google:${font}`)}
            className="flex min-h-11 w-full items-center justify-between rounded-md px-3 text-left text-sm hover:bg-surface-raised focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ink aria-pressed:bg-surface-raised aria-pressed:font-semibold disabled:opacity-50"
          >
            <span>{font}</span>
            {value === `google:${font}` && <span aria-hidden="true">✓</span>}
          </button>
        ))}
        {!matches.length && (
          <p className="p-3 text-sm text-muted-foreground">No fonts match that search.</p>
        )}
        {limit < matches.length && (
          <Button
            type="button"
            variant="ghost"
            disabled={disabled}
            onClick={() => setLimit((current) => current + PAGE_SIZE)}
            className="w-full"
          >
            Show more fonts
          </Button>
        )}
      </div>
      <p className="text-xs leading-5 text-muted-foreground">
        The selected font is served by Linkeh. Font files are retrieved and cached when first
        needed.
      </p>
    </div>
  );
}
