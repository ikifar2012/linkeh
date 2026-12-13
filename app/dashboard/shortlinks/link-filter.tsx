"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Input } from "@/components/ui/input";

export function LinkFilter({
  items,
}: {
  items: Array<{ id: string; text: string; active: boolean; row: ReactNode }>;
}) {
  const search = useRef<HTMLInputElement>(null);
  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if (
        event.key !== "/" ||
        event.ctrlKey ||
        event.altKey ||
        event.metaKey ||
        event.defaultPrevented ||
        event.isComposing ||
        document.querySelector('[role="dialog"],[role="alertdialog"]')
      )
        return;
      if (
        event.target instanceof HTMLElement &&
        (event.target.isContentEditable || event.target.closest("input,textarea,select"))
      )
        return;
      event.preventDefault();
      search.current?.focus();
      search.current?.select();
    }
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, []);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const term = query.trim().toLowerCase();
  const visible = items.filter(
    (item) =>
      (status === "all" || item.active === (status === "active")) &&
      item.text.toLowerCase().includes(term),
  );
  const matches = new Set(visible);
  return (
    <>
      <div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <Input
          type="search"
          ref={search}
          aria-keyshortcuts="/"
          title="Search links (/)"
          placeholder="Find a link…"
          aria-label="Find a link or destination"
          className="min-w-0 flex-[1_1_12rem]"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          aria-label="Link status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="min-h-11 rounded-lg border border-line bg-surface px-2 text-base sm:text-sm"
        >
          <option value="all">All links</option>
          <option value="active">Active</option>
          <option value="paused">Paused</option>
        </select>
      </div>
      <p role="status" className="sr-only">
        {visible.length} matching links
      </p>
      {!visible.length && (
        <div className="rounded-xl border border-dashed border-line p-6 text-center text-sm">
          <p>No links match your filters.</p>
          <button
            className="mt-2 min-h-11 px-3 font-medium text-accent"
            onClick={() => {
              setQuery("");
              setStatus("all");
            }}
          >
            Clear filters
          </button>
        </div>
      )}
      <div className="space-y-3">
        {items.map((item) => (
          <div key={item.id} hidden={!matches.has(item)}>
            {item.row}
          </div>
        ))}
      </div>
    </>
  );
}
