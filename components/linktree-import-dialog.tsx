"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { ArrowDownToLine, ArrowLeft, Search, Link2, LoaderCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { SocialIcon, socialPlatformNames } from "@/components/social-icon";
import { readLinktreeProfile } from "@/app/dashboard/profile/linktree-actions";
import type { LinktreeImport } from "@/lib/profile/linktree-import";
import type { ProfileBlock, ProfileDocument } from "@/lib/profile/schema";

export type ImportedSelection = {
  blocks: ProfileBlock[];
  profile?: Partial<ProfileDocument["profile"]>;
};
const canonical = (url: string) => {
  try {
    return new URL(url).href;
  } catch {
    return url;
  }
};
function blockUrls(blocks: ProfileBlock[]) {
  return new Set(
    blocks.flatMap((block) =>
      block.type === "link"
        ? [canonical(block.data.url)]
        : block.type === "socials"
          ? block.data.items.map((item) => canonical(item.url))
          : block.type === "image" && block.data.href
            ? [canonical(block.data.href)]
            : [],
    ),
  );
}

export function LinktreeImportDialog({
  existing,
  disabled,
  onImport,
  readProfile = readLinktreeProfile,
}: {
  existing: ProfileBlock[];
  disabled: boolean;
  onImport: (selection: ImportedSelection) => string | null;
  readProfile?: typeof readLinktreeProfile;
}) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [data, setData] = useState<LinktreeImport | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [includeProfile, setIncludeProfile] = useState(false);
  const request = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const reviewRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (data) reviewRef.current?.focus();
  }, [data]);
  const existingUrls = useMemo(() => blockUrls(existing), [existing]);
  const rows = useMemo(
    () =>
      data?.blocks.flatMap((block) => {
        if (block.type === "socials")
          return block.data.items.map((item, index) => ({
            key: `${block.id}:${index}`,
            title: item.label || socialPlatformNames[item.platform] || "Website",
            url: item.url,
            platform: item.platform,
          }));
        if (block.type === "link")
          return [{ key: block.id, title: block.data.title, url: block.data.url, platform: "" }];
        if (block.type === "heading")
          return [{ key: block.id, title: block.data.text, url: "", platform: "" }];
        return [];
      }) ?? [],
    [data],
  );
  const available = rows.filter((row) => !row.url || !existingUrls.has(canonical(row.url)));
  const selectedCount = available.filter((row) => selected.has(row.key)).length;
  const setRow = (key: string, checked: boolean) =>
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(key);
      else next.delete(key);
      return next;
    });

  function apply() {
    if (!data) return;
    const blocks = data.blocks.flatMap((block): ProfileBlock[] => {
      if (block.type === "socials") {
        const items = block.data.items.filter(
          (item, index) =>
            selected.has(`${block.id}:${index}`) && !existingUrls.has(canonical(item.url)),
        );
        return items.length ? [{ ...block, data: { items } }] : [];
      }
      if (
        !selected.has(block.id) ||
        (block.type === "link" && existingUrls.has(canonical(block.data.url)))
      )
        return [];
      return [block];
    });
    const profile = includeProfile
      ? {
          ...(data.displayName ? { displayName: data.displayName } : {}),
          ...(data.bio ? { bio: data.bio } : {}),
          ...(data.avatar ? { avatar: data.avatar } : {}),
        }
      : undefined;
    const problem = onImport({ blocks, profile });
    if (problem) {
      setError(problem);
      return;
    }
    setOpen(false);
    setData(null);
    setSelected(new Set());
    setIncludeProfile(false);
    setError("");
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          request.current++;
          setBusy(false);
          setData(null);
          setSelected(new Set());
          setIncludeProfile(false);
          setError("");
        }
      }}
    >
      <Dialog.Trigger
        disabled={disabled}
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm font-medium hover:bg-surface-raised disabled:opacity-50"
      >
        <ArrowDownToLine size={16} aria-hidden="true" />
        Import from Linktree
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/75" />
        <Dialog.Popup
          initialFocus={inputRef}
          className="fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100%_-_2rem)] max-w-xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-line bg-surface text-ink shadow-2xl outline-none"
        >
          <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line p-5 sm:px-6">
            <div>
              <Dialog.Title className="text-lg font-semibold tracking-tight">
                Import from Linktree
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-sm leading-6 text-muted">
                {data
                  ? "Choose the links to add to your page."
                  : "Bring your public links over in a few clicks."}
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label="Close Linktree import"
              className="grid size-10 shrink-0 place-items-center rounded-lg text-muted hover:bg-surface-raised"
            >
              <X size={18} />
            </Dialog.Close>
          </div>
          <div className="min-h-0 overflow-y-auto p-5 sm:px-6">
            {!data ? (
              <form
                id="linktree-import-source"
                onSubmit={async (event) => {
                  event.preventDefault();
                  const version = ++request.current;
                  setBusy(true);
                  setError("");
                  try {
                    const result = await readProfile(url);
                    if (version !== request.current) return;
                    if (!result.ok) {
                      setError(result.error);
                      return;
                    }
                    setData(result.data);
                    setSelected(
                      new Set(
                        result.data.blocks.flatMap((block) =>
                          block.type === "socials"
                            ? block.data.items
                                .map((item, index) =>
                                  !existingUrls.has(canonical(item.url))
                                    ? `${block.id}:${index}`
                                    : "",
                                )
                                .filter(Boolean)
                            : block.type === "link" && existingUrls.has(canonical(block.data.url))
                              ? []
                              : [block.id],
                        ),
                      ),
                    );
                  } catch {
                    if (version === request.current)
                      setError("Couldn’t read that Linktree. Please try again.");
                  } finally {
                    if (version === request.current) setBusy(false);
                  }
                }}
              >
                <div className="mb-5 flex items-center gap-4 rounded-xl border border-line bg-canvas p-4">
                  <span className="grid size-12 shrink-0 place-items-center rounded-xl border border-line bg-surface-raised">
                    <ArrowDownToLine size={22} />
                  </span>
                  <div>
                    <p className="text-sm font-medium">Your links, ready for a fresh start</p>
                    <p className="mt-1 text-xs leading-5 text-muted">
                      Review the results before adding anything to your draft.
                    </p>
                  </div>
                </div>
                <label className="grid gap-2 text-sm font-medium">
                  Linktree URL
                  <input
                    ref={inputRef}
                    required
                    disabled={busy}
                    inputMode="url"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    value={url}
                    onChange={(event) => setUrl(event.target.value)}
                    placeholder="https://linktr.ee/yourname"
                    className="editor-input"
                  />
                </label>
                <p className="mt-3 text-xs leading-5 text-muted">
                  Use a public Linktree profile. Password-protected pages and apps without a website
                  address can’t be imported.
                </p>
              </form>
            ) : (
              <>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <p ref={reviewRef} tabIndex={-1} className="text-sm font-medium outline-none">
                    {rows.length} {rows.length === 1 ? "item found" : "items found"}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setData(null);
                      setError("");
                    }}
                    className="inline-flex min-h-10 items-center gap-1.5 text-xs text-muted hover:text-ink"
                  >
                    <ArrowLeft size={13} />
                    Change URL
                  </button>
                </div>
                <label className="mb-2 flex min-h-11 items-center gap-3 px-3 text-sm">
                  <Checkbox
                    checked={available.length > 0 && selectedCount === available.length}
                    indeterminate={selectedCount > 0 && selectedCount < available.length}
                    disabled={!available.length}
                    onCheckedChange={(checked) =>
                      setSelected(checked ? new Set(available.map((row) => row.key)) : new Set())
                    }
                  />
                  Select all available
                </label>
                <div className="max-h-72 overflow-y-auto rounded-xl border border-line divide-y divide-line">
                  {rows.map((row) => {
                    const duplicate = Boolean(row.url && existingUrls.has(canonical(row.url)));
                    return (
                      <label
                        key={row.key}
                        className={`flex cursor-pointer items-start gap-3 p-3.5 ${duplicate ? "opacity-50" : "hover:bg-surface-raised"}`}
                      >
                        <Checkbox
                          checked={selected.has(row.key) && !duplicate}
                          disabled={duplicate}
                          onCheckedChange={(checked) => setRow(row.key, checked)}
                          className="mt-0.5"
                        />
                        <span aria-hidden="true" className="mt-0.5 text-muted">
                          {row.platform ? (
                            <SocialIcon platform={row.platform} />
                          ) : (
                            <Link2 size={18} />
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block break-words text-sm font-medium">{row.title}</span>
                          <span className="mt-1 block truncate text-xs text-muted" title={row.url}>
                            {duplicate ? "Already on your page" : row.url || "Section heading"}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
                {data.skipped > 0 && (
                  <p className="mt-3 text-xs leading-5 text-muted">
                    {data.skipped} unsupported, protected, scheduled, or over-limit{" "}
                    {data.skipped === 1 ? "item was" : "items were"} skipped.
                  </p>
                )}
                {(data.displayName || data.bio || data.avatar) && (
                  <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-line p-4">
                    <Checkbox
                      checked={includeProfile}
                      onCheckedChange={setIncludeProfile}
                      className="mt-0.5"
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">
                        Also use the Linktree profile details
                      </span>
                      <span className="mt-1 block text-xs leading-5 text-muted">
                        {data.displayName || "Profile name"}
                        {data.bio ? " · Bio" : ""}
                        {data.avatar ? " · Photo" : ""}. This updates the corresponding details in
                        your draft.
                      </span>
                    </span>
                  </label>
                )}
                <p className="mt-4 text-xs leading-5 text-muted">
                  Selected links are added after your existing content. Publish when you’re ready to
                  make them live.
                </p>
              </>
            )}
            {error && (
              <p role="alert" className="mt-4 text-sm text-danger">
                {error}
              </p>
            )}
          </div>
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-line p-4 sm:px-6">
            <Dialog.Close render={<Button variant="secondary" />}>Cancel</Dialog.Close>
            {data ? (
              <Button onClick={apply} disabled={disabled || (!selectedCount && !includeProfile)}>
                Add {selectedCount ? `${selectedCount} selected` : "profile details"}
              </Button>
            ) : (
              <Button type="submit" form="linktree-import-source" disabled={busy || !url.trim()}>
                {busy ? (
                  <>
                    <LoaderCircle size={16} className="animate-spin" />
                    Reading Linktree…
                  </>
                ) : (
                  <>
                    Find links
                    <Search size={14} />
                  </>
                )}
              </Button>
            )}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
