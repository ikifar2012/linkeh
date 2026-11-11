"use client";

import { useEffect, useRef, useState } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Dialog } from "@base-ui/react/dialog";
import {
  profileDocumentV1Schema,
  profileExceedsWriteLimit,
  PROFILE_SIZE_ERROR,
  type ProfileBlock,
  type ProfileDocument,
} from "@/lib/profile/schema";
import { blockRegistry } from "@/lib/profile/registry";
import { normalizeWebAddress } from "@/lib/profile/url";
import { creatorAddress } from "@/lib/profile/address";
import { sameTheme } from "@/lib/profile/theme";
import Link from "next/link";
import { ChevronDown, Download, Eye, GripVertical, Plus, Upload, X } from "lucide-react";
import { publishProfile, saveProfile, validateImportedProfile } from "./actions";
import { optimizeImageForUpload } from "@/lib/client/image-optimizer";
import { PublicProfile } from "@/components/public-profile";
import { ThemePicker } from "@/components/theme-picker";

function SortableBlock({
  block,
  onChange,
  onDelete,
  onUpload,
  advancedCustomization,
  fieldError,
  theme,
  busy,
  position,
  total,
  onMove,
}: {
  block: ProfileBlock;
  onChange: (next: ProfileBlock) => void;
  onDelete: (restoreFocus: boolean) => void;
  onUpload: (file: File, blockId: string) => Promise<string | null>;
  advancedCustomization: boolean;
  fieldError: { field: string; message: string } | null;
  theme: ProfileDocument["theme"];
  busy: boolean;
  position: number;
  total: number;
  onMove: (direction: -1 | 1) => void;
}) {
  const summary =
    block.type === "link"
      ? block.data.title.trim() || "Untitled link"
      : block.type === "heading" || block.type === "text"
        ? block.data.text.trim() || (block.type === "heading" ? "Untitled heading" : "Empty text")
        : block.type === "image"
          ? block.data.caption?.trim() || (block.data.src ? "Image" : "Add an image")
          : `${block.data.items.length} social ${block.data.items.length === 1 ? "link" : "links"}`;
  const [expanded, setExpanded] = useState(() =>
    block.type === "link"
      ? !block.data.title || !block.data.url
      : block.type === "heading" || block.type === "text"
        ? !block.data.text
        : block.type === "image"
          ? !block.data.src
          : block.data.items.some((item) => !item.url),
  );
  useEffect(() => {
    if (fieldError) setExpanded(true);
  }, [fieldError]);
  useEffect(() => {
    if (!fieldError || !expanded) return;
    window.document
      .querySelector<HTMLElement>(
        `[data-block-id="${window.CSS.escape(block.id)}"] [data-editor-field="${window.CSS.escape(fieldError.field)}"]`,
      )
      ?.focus();
  }, [block.id, fieldError, expanded]);
  const errorId = `error-${block.id}`;
  const fieldProps = (field: string) => ({
    "data-editor-field": field,
    "aria-invalid": fieldError?.field === field || undefined,
    "aria-describedby": fieldError?.field === field ? errorId : undefined,
  });
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: block.id,
  });
  const style = { transform: CSS.Transform.toString(transform), transition };
  const updateText = (field: string, value: string) => {
    if (block.type === "link") onChange({ ...block, data: { ...block.data, [field]: value } });
    else if (block.type === "heading") onChange({ ...block, data: { ...block.data, text: value } });
    else if (block.type === "text") onChange({ ...block, data: { text: value } });
    else if (block.type === "image")
      onChange({ ...block, data: { ...block.data, [field]: value } });
  };
  return (
    <article
      ref={setNodeRef}
      style={style}
      data-block-id={block.id}
      className={`rounded-2xl border border-line bg-surface p-4 ${isDragging ? "z-10 shadow-xl" : ""}`}
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={`Reorder ${blockRegistry[block.type].label}: ${summary}`}
          className="grid size-11 cursor-grab touch-none place-items-center rounded-lg text-muted hover:bg-surface-raised active:cursor-grabbing"
          {...attributes}
          {...listeners}
        >
          <GripVertical size={16} />
        </button>
        <button
          type="button"
          data-editor-field="toggle"
          aria-expanded={expanded}
          aria-controls={`block-content-${block.id}`}
          onClick={() => setExpanded((value) => !value)}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg text-left"
        >
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{summary}</span>
            <span className="mt-0.5 block text-xs text-muted">
              {blockRegistry[block.type].label}
              {block.enabled ? "" : " · Hidden"}
            </span>
          </span>
          <ChevronDown size={17} aria-hidden="true" className={expanded ? "rotate-180" : ""} />
        </button>
      </div>
      <div id={`block-content-${block.id}`} hidden={!expanded} className="pt-4">
        <div className="mb-4 flex items-center justify-between gap-4">
          <label className="flex min-h-11 items-center gap-2 text-sm text-muted">
            <input
              type="checkbox"
              checked={block.enabled}
              onChange={(e) => onChange({ ...block, enabled: e.target.checked })}
            />
            Visible on your page
          </label>
          <button
            type="button"
            disabled={busy}
            onClick={(event) => onDelete(event.detail === 0)}
            className="min-h-11 px-2 text-sm text-danger disabled:opacity-40"
          >
            Remove
          </button>
        </div>
        <div className="mb-4 flex items-center gap-2 text-xs text-muted">
          <span className="mr-auto">
            Position {position + 1} of {total}
          </span>
          <button
            type="button"
            aria-label={`Move ${summary} up`}
            aria-disabled={position === 0}
            onClick={() => {
              if (position > 0) onMove(-1);
            }}
            className="min-h-11 rounded-lg border border-line px-3 aria-disabled:opacity-40"
          >
            Move up
          </button>
          <button
            type="button"
            aria-label={`Move ${summary} down`}
            aria-disabled={position === total - 1}
            onClick={() => {
              if (position < total - 1) onMove(1);
            }}
            className="min-h-11 rounded-lg border border-line px-3 aria-disabled:opacity-40"
          >
            Move down
          </button>
        </div>
        {block.type === "link" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1.5 text-xs text-muted">
              Title
              <input
                {...fieldProps("title")}
                aria-label="Link title"
                className="editor-input"
                placeholder="Link title"
                value={block.data.title}
                onChange={(e) => updateText("title", e.target.value)}
              />
            </label>
            <label className="grid gap-1.5 text-xs text-muted">
              Web address
              <input
                {...fieldProps("url")}
                aria-label="Link web address"
                type="url"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                className="editor-input"
                placeholder="https://example.com"
                value={block.data.url}
                onChange={(e) => updateText("url", e.target.value)}
                onBlur={(e) => {
                  const normalized = normalizeWebAddress(e.target.value);
                  if (normalized !== block.data.url) updateText("url", normalized);
                }}
              />
            </label>
            <label className="grid gap-1.5 text-xs text-muted sm:col-span-2">
              Description (optional)
              <input
                {...fieldProps("description")}
                aria-label="Link description (optional)"
                className="editor-input"
                placeholder="Add a short description (optional)"
                maxLength={240}
                value={block.data.description ?? ""}
                onChange={(e) =>
                  onChange({
                    ...block,
                    data: { ...block.data, description: e.target.value || undefined },
                  })
                }
              />
            </label>
          </div>
        ) : null}
        {block.type === "heading" || block.type === "text" ? (
          <div className="grid gap-2">
            <label className="grid gap-1.5 text-xs text-muted">
              {block.type === "heading" ? "Heading" : "Text"}
              <textarea
                {...fieldProps("text")}
                aria-label={blockRegistry[block.type].label}
                className="editor-input min-h-20"
                placeholder={block.type === "heading" ? "Add a heading" : "Write something…"}
                value={block.data.text}
                onChange={(e) => updateText("text", e.target.value)}
              />
            </label>
            {block.type === "heading" && (
              <label className="grid max-w-40 gap-1 text-xs text-muted">
                Heading level
                <select
                  className="editor-input"
                  value={block.data.level}
                  onChange={(e) =>
                    onChange({
                      ...block,
                      data: { ...block.data, level: Number(e.target.value) as 2 | 3 },
                    })
                  }
                >
                  <option value={2}>Heading 2</option>
                  <option value={3}>Heading 3</option>
                </select>
              </label>
            )}
          </div>
        ) : null}
        {block.type === "image" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1.5 text-xs text-muted">
              Image address
              <input
                {...fieldProps("src")}
                aria-label="Image address"
                type="url"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                className="editor-input"
                placeholder="Image URL"
                value={block.data.src}
                onChange={(e) => updateText("src", e.target.value)}
                onBlur={(e) => {
                  const normalized = normalizeWebAddress(e.target.value);
                  if (normalized !== block.data.src) updateText("src", normalized);
                }}
              />
            </label>
            <label className="grid gap-1.5 text-xs text-muted">
              Image description
              <input
                {...fieldProps("alt")}
                aria-label="Image description"
                aria-describedby={
                  fieldError?.field === "alt"
                    ? `image-help-${block.id} ${errorId}`
                    : `image-help-${block.id}`
                }
                className="editor-input"
                placeholder="Describe the image"
                value={block.data.alt}
                onChange={(e) => updateText("alt", e.target.value)}
              />
              <span id={`image-help-${block.id}`}>
                Describe the image for screen readers, or leave empty if decorative.
              </span>
            </label>
            <label className="grid gap-1.5 text-xs text-muted">
              Link destination (optional)
              <input
                {...fieldProps("href")}
                aria-label="Link destination (optional)"
                type="url"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                className="editor-input"
                placeholder="Optional click-through URL"
                value={block.data.href ?? ""}
                onChange={(e) =>
                  onChange({
                    ...block,
                    data: { ...block.data, href: e.target.value.trim() || undefined },
                  })
                }
                onBlur={(e) => {
                  const normalized = normalizeWebAddress(e.target.value);
                  if (normalized !== (block.data.href ?? ""))
                    onChange({ ...block, data: { ...block.data, href: normalized || undefined } });
                }}
              />
            </label>
            <label className="inline-flex min-h-11 cursor-pointer items-center text-xs text-accent focus-within:outline focus-within:outline-2 focus-within:outline-offset-2">
              Upload image
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                className="sr-only"
                disabled={busy}
                onChange={async (e) => {
                  const input = e.currentTarget;
                  const file = input.files?.[0];
                  if (file) {
                    await onUpload(file, block.id);
                    input.value = "";
                  }
                }}
              />
            </label>
            {block.data.caption !== undefined && (
              <label className="grid gap-1.5 text-xs text-muted sm:col-span-2">
                Caption
                <input
                  {...fieldProps("caption")}
                  aria-label="Image caption"
                  className="editor-input"
                  placeholder="Caption"
                  value={block.data.caption}
                  onChange={(e) =>
                    onChange({ ...block, data: { ...block.data, caption: e.target.value } })
                  }
                />
              </label>
            )}
            {block.data.caption === undefined && (
              <button
                type="button"
                className="text-xs text-accent"
                onClick={() => onChange({ ...block, data: { ...block.data, caption: "" } })}
              >
                Add caption
              </button>
            )}
          </div>
        ) : null}
        <details className="mt-3">
          <summary className="cursor-pointer text-xs text-muted">Block styling</summary>
          {!advancedCustomization && (
            <p className="mt-2 text-xs text-muted">
              Block styling is a Pro feature. <Link href="/dashboard/billing">View plans</Link>
            </p>
          )}
          <fieldset
            disabled={!advancedCustomization}
            className="mt-3 flex flex-wrap items-end gap-3"
          >
            <label className="grid gap-1 text-[11px] text-muted">
              Background
              <input
                type="color"
                value={block.style.background ?? theme.background}
                onChange={(e) =>
                  onChange({ ...block, style: { ...block.style, background: e.target.value } })
                }
              />
            </label>
            <label className="grid gap-1 text-[11px] text-muted">
              Text
              <input
                type="color"
                value={block.style.foreground ?? theme.foreground}
                onChange={(e) =>
                  onChange({ ...block, style: { ...block.style, foreground: e.target.value } })
                }
              />
            </label>
            {(block.type === "link" || block.type === "heading" || block.type === "socials") && (
              <label className="grid gap-1 text-[11px] text-muted">
                Accent
                <input
                  type="color"
                  value={block.style.accent ?? theme.accent}
                  onChange={(e) =>
                    onChange({ ...block, style: { ...block.style, accent: e.target.value } })
                  }
                />
              </label>
            )}
            <label className="grid gap-1 text-[11px] text-muted">
              Shape
              <select
                className="editor-input"
                value={block.style.radius ?? ""}
                onChange={(e) => {
                  const style = { ...block.style };
                  if (e.target.value)
                    style.radius = e.target.value as NonNullable<ProfileBlock["style"]["radius"]>;
                  else delete style.radius;
                  onChange({ ...block, style });
                }}
              >
                <option value="">Default</option>
                <option value="small">Small</option>
                <option value="medium">Medium</option>
                <option value="large">Large</option>
                <option value="pill">Pill</option>
                <option value="none">Square</option>
              </select>
            </label>
            <label className="grid gap-1 text-[11px] text-muted">
              {block.type === "image" ? "Caption alignment" : "Alignment"}
              <select
                className="editor-input"
                value={block.style.alignment ?? ""}
                onChange={(e) => {
                  const style = { ...block.style };
                  if (e.target.value)
                    style.alignment = e.target.value as NonNullable<
                      ProfileBlock["style"]["alignment"]
                    >;
                  else delete style.alignment;
                  onChange({ ...block, style });
                }}
              >
                <option value="">Default</option>
                <option value="left">Left</option>
                <option value="center">Center</option>
                <option value="right">Right</option>
              </select>
            </label>
            <button
              type="button"
              disabled={Object.keys(block.style).length === 0}
              className="min-h-11 text-xs text-muted underline underline-offset-4 disabled:opacity-40"
              onClick={() => onChange({ ...block, style: {} })}
            >
              Reset styling
            </button>
          </fieldset>
        </details>
        {block.type === "socials" ? (
          <div className="space-y-2">
            {block.data.items.map((item, index) => (
              <div
                key={`${block.id}-${index}`}
                className="grid gap-2 sm:grid-cols-[130px_1fr_1fr_auto]"
              >
                <label className="grid gap-1.5 text-xs text-muted">
                  Platform
                  <select
                    aria-label="Social platform"
                    className="editor-input"
                    value={item.platform}
                    onChange={(e) =>
                      onChange({
                        ...block,
                        data: {
                          items: block.data.items.map((entry, i) =>
                            i === index
                              ? { ...entry, platform: e.target.value as typeof entry.platform }
                              : entry,
                          ),
                        },
                      })
                    }
                  >
                    {[
                      "instagram",
                      "tiktok",
                      "youtube",
                      "x",
                      "twitter",
                      "facebook",
                      "linkedin",
                      "github",
                      "twitch",
                      "spotify",
                      "other",
                    ].map((platform) => (
                      <option key={platform} value={platform}>
                        {platform}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1.5 text-xs text-muted">
                  Web address
                  <input
                    {...fieldProps(`items.${index}.url`)}
                    aria-label="Social web address"
                    type="url"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    className="editor-input"
                    placeholder="https://…"
                    value={item.url}
                    onChange={(e) =>
                      onChange({
                        ...block,
                        data: {
                          items: block.data.items.map((entry, i) =>
                            i === index ? { ...entry, url: e.target.value } : entry,
                          ),
                        },
                      })
                    }
                    onBlur={(e) => {
                      const normalized = normalizeWebAddress(e.target.value);
                      if (normalized !== item.url)
                        onChange({
                          ...block,
                          data: {
                            items: block.data.items.map((entry, i) =>
                              i === index ? { ...entry, url: normalized } : entry,
                            ),
                          },
                        });
                    }}
                  />
                </label>
                <label className="grid gap-1.5 text-xs text-muted">
                  Label (optional)
                  <input
                    {...fieldProps(`items.${index}.label`)}
                    aria-label="Social label (optional)"
                    className="editor-input"
                    placeholder="Optional label"
                    value={item.label ?? ""}
                    onChange={(e) =>
                      onChange({
                        ...block,
                        data: {
                          items: block.data.items.map((entry, i) =>
                            i === index ? { ...entry, label: e.target.value || undefined } : entry,
                          ),
                        },
                      })
                    }
                  />
                </label>
                <button
                  type="button"
                  aria-label="Remove social link"
                  disabled={block.data.items.length <= 1}
                  onClick={() =>
                    onChange({
                      ...block,
                      data: { items: block.data.items.filter((_, i) => i !== index) },
                    })
                  }
                  className="min-h-11 px-2 text-sm text-danger disabled:opacity-40 sm:self-end"
                >
                  ×
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...block,
                  data: {
                    items: [...block.data.items, { platform: "other", url: "", label: "" }],
                  },
                })
              }
              className="rounded-full border border-line px-3 py-2 text-xs"
            >
              + Add social link
            </button>
          </div>
        ) : null}
        {fieldError && (
          <p id={errorId} role="alert" className="mt-3 text-sm text-danger">
            {fieldError.message}
          </p>
        )}
      </div>
    </article>
  );
}

function newBlock(type: ProfileBlock["type"]): ProfileBlock {
  const id = `block_${crypto.randomUUID().replaceAll("-", "")}`;
  const base = { id, enabled: true, style: {} };
  if (type === "link") return { ...base, type, data: { title: "", url: "" } };
  if (type === "heading") return { ...base, type, data: { text: "", level: 2 } };
  if (type === "text") return { ...base, type, data: { text: "" } };
  if (type === "image") return { ...base, type, data: { src: "", alt: "" } };
  return {
    ...base,
    type,
    data: { items: [{ platform: "instagram", url: "" }] },
  };
}

export default function ProfileEditor({
  initial,
  baseDomain,
  customDomain,
}: {
  baseDomain: string;
  customDomain: string | null;
  initial: {
    username: string;
    document: ProfileDocument;
    revision: number;
    advancedCustomization: boolean;
    published: boolean;
    hasUnpublishedChanges: boolean;
  };
}) {
  const [document, setDocument] = useState<ProfileDocument>(initial.document);
  const [revision, setRevision] = useState(initial.revision);
  const [notice, setNotice] = useState("");
  const [noticeIsError, setNoticeIsError] = useState(false);
  const [fieldError, setFieldError] = useState<{
    blockId: string;
    field: string;
    message: string;
  } | null>(null);
  const [publishedUrl, setPublishedUrl] = useState("");
  const [previousTheme, setPreviousTheme] = useState<ProfileDocument["theme"] | null>(null);
  const [removedBlocks, setRemovedBlocks] = useState<Array<{ block: ProfileBlock; index: number }>>(
    [],
  );
  const [username, setUsername] = useState(initial.username);
  const [savedSnapshot, setSavedSnapshot] = useState(() =>
    JSON.stringify({ username: initial.username, document: initial.document }),
  );
  const [isPublished, setIsPublished] = useState(initial.published);
  const [reorderMessage, setReorderMessage] = useState("");
  const [hasUnpublishedChanges, setHasUnpublishedChanges] = useState(initial.hasUnpublishedChanges);
  const [busy, setBusy] = useState<"save" | "publish" | "upload" | "import" | null>(null);
  const pendingBlockFocus = useRef<{ id: string; field: string } | null>(null);
  const pendingUndoFocus = useRef(false);
  const undoButton = useRef<HTMLButtonElement>(null);
  const hasUnsavedChanges = JSON.stringify({ username, document }) !== savedSnapshot;
  useEffect(() => {
    const pending = pendingBlockFocus.current;
    if (!pending) return;
    pendingBlockFocus.current = null;
    window.document
      .querySelector<HTMLElement>(
        `[data-block-id="${window.CSS.escape(pending.id)}"] [data-editor-field="${window.CSS.escape(pending.field)}"]`,
      )
      ?.focus();
  }, [document.blocks]);
  useEffect(() => {
    if (!pendingUndoFocus.current || removedBlocks.length === 0) return;
    pendingUndoFocus.current = false;
    undoButton.current?.focus();
  }, [removedBlocks]);
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const warnBeforeLeaving = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    const warnBeforeNavigation = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        !(event.target instanceof Element)
      )
        return;
      const link = event.target.closest("a[href]");
      if (!(link instanceof HTMLAnchorElement) || link.target || link.hasAttribute("download"))
        return;
      const destination = new URL(link.href, window.location.href);
      if (
        destination.origin !== window.location.origin ||
        (destination.pathname === window.location.pathname &&
          destination.search === window.location.search)
      )
        return;
      if (!window.confirm("You have unsaved changes. Leave without saving your draft?")) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", warnBeforeLeaving);
    window.document.addEventListener("click", warnBeforeNavigation, true);
    return () => {
      window.removeEventListener("beforeunload", warnBeforeLeaving);
      window.document.removeEventListener("click", warnBeforeNavigation, true);
    };
  }, [hasUnsavedChanges]);
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const patchProfile = (field: "displayName" | "bio", value: string) =>
    setDocument((current) => ({ ...current, profile: { ...current.profile, [field]: value } }));
  const addBlock = (type: ProfileBlock["type"]) => {
    const block = newBlock(type);
    pendingBlockFocus.current = {
      id: block.id,
      field:
        type === "link"
          ? "title"
          : type === "image"
            ? "src"
            : type === "socials"
              ? "items.0.url"
              : "text",
    };
    setDocument((current) => ({ ...current, blocks: [...current.blocks, block] }));
    setReorderMessage(`${blockRegistry[type].label} added. Complete its details below.`);
  };
  const save = async (publish = false) => {
    const validated = profileDocumentV1Schema.safeParse(document);
    if (!validated.success) {
      const issue = validated.error.issues[0];
      const index = issue?.path[0] === "blocks" ? issue.path[1] : undefined;
      const block = typeof index === "number" ? document.blocks[index] : undefined;
      const field = issue?.path.slice(3).join(".") ?? "";
      if (block && field) {
        const label =
          field.endsWith("url") || field === "href"
            ? "URL"
            : field === "src"
              ? "image"
              : field.endsWith("title")
                ? "title"
                : field.endsWith("text")
                  ? "text"
                  : field.endsWith("label")
                    ? "label"
                    : field;
        const message = `Check the ${label}: ${issue?.message ?? "This field is required."}`;
        setFieldError({ blockId: block.id, field, message });
        const target = window.document.querySelector<HTMLElement>(
          `[data-block-id="${window.CSS.escape(block.id)}"] [data-editor-field="${window.CSS.escape(field)}"]`,
        );
        target?.focus();
      } else {
        setFieldError(null);
        const target = issue?.path[0] === "profile" ? issue.path[1] : undefined;
        if (typeof target === "string")
          window.document
            .querySelector<HTMLElement>(`[data-profile-field="${window.CSS.escape(target)}"]`)
            ?.focus();
      }
      setNoticeIsError(true);
      setNotice(
        issue?.path[0] === "blocks" && issue.path.length === 1
          ? issue.message
          : block && typeof index === "number"
            ? `Check block ${index + 1} (${blockRegistry[block.type].label}).`
            : "Check your profile details and complete all required fields.",
      );
      return;
    }
    if (profileExceedsWriteLimit(validated.data)) {
      setFieldError(null);
      setNoticeIsError(true);
      setNotice(PROFILE_SIZE_ERROR);
      return;
    }
    setFieldError(null);
    setBusy(publish ? "publish" : "save");
    setNotice("");
    setNoticeIsError(false);
    setPublishedUrl("");
    try {
      let savedRevision = revision;
      if (hasUnsavedChanges) {
        const saved = await saveProfile({ username, document, revision });
        if (!saved.ok) throw new Error(saved.error);
        savedRevision = saved.revision;
        setRevision(saved.revision);
        setSavedSnapshot(JSON.stringify({ username, document }));
        setHasUnpublishedChanges(true);
      }
      if (publish) {
        const published = await publishProfile(savedRevision);
        if (!published.ok) throw new Error(published.error);
        setIsPublished(true);
        setHasUnpublishedChanges(false);
        setPublishedUrl(
          customDomain
            ? `https://${customDomain}`
            : creatorAddress(username, baseDomain, window.location.origin),
        );
      }
      setNotice(
        publish
          ? "Your page is live."
          : hasUnsavedChanges
            ? "Draft saved. Publish when you’re ready to share."
            : "Your draft is already saved.",
      );
    } catch (error) {
      setNoticeIsError(true);
      const message = error instanceof Error ? error.message : "Could not save your page.";
      setNotice(
        message.includes("another session") || message.includes("changed while publishing")
          ? `${message} Export your changes first if you want to keep them.`
          : message,
      );
    } finally {
      setBusy(null);
    }
  };
  const uploadAsset = async (file?: File, blockId?: string): Promise<string | null> => {
    if (!file) return null;
    setBusy("upload");
    setNotice("Uploading image…");
    setPublishedUrl("");
    setNoticeIsError(false);
    try {
      const optimized = await optimizeImageForUpload(file);
      const form = new FormData();
      form.set("file", optimized);
      const response = await fetch("/api/assets", { method: "POST", body: form });
      const result = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !result.url) throw new Error(result.error ?? "Could not upload image.");
      if (!blockId)
        setDocument((current) => ({
          ...current,
          profile: { ...current.profile, avatar: result.url! },
        }));
      else
        setDocument((current) => ({
          ...current,
          blocks: current.blocks.map((block) =>
            block.id === blockId && block.type === "image"
              ? { ...block, data: { ...block.data, src: result.url! } }
              : block,
          ),
        }));
      setNotice("Image uploaded. Save your draft to keep the change.");
      return result.url;
    } catch (error) {
      setNoticeIsError(true);
      setNotice(error instanceof Error ? error.message : "Could not upload image.");
      return null;
    } finally {
      setBusy(null);
    }
  };
  const uploadAvatar = (file?: File) => uploadAsset(file);
  const exportJson = () => {
    const file = new Blob([JSON.stringify(document, null, 2)], { type: "application/json" });
    const href = URL.createObjectURL(file);
    const anchor = Object.assign(window.document.createElement("a"), {
      href,
      download: `${username || "linkeh-profile"}.json`,
    });
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(href), 1000);
  };
  const importJson = async (file?: File) => {
    if (!file) return;
    setBusy("import");
    setNotice("Checking your file…");
    setPublishedUrl("");
    setNoticeIsError(false);
    try {
      if (file.size > 8 * 1024 * 1024) throw new Error("Choose a JSON file smaller than 8 MB.");
      let parsed: unknown;
      try {
        parsed = JSON.parse(await file.text());
      } catch {
        throw new Error("This file isn’t valid JSON. Choose a Linkeh profile export.");
      }
      const checked = await validateImportedProfile(parsed);
      if (!checked.ok) throw new Error(checked.error);
      if (
        !window.confirm(
          "Replace the page in the editor with this import? Unsaved changes will be lost. Your saved draft and published page won’t change until you save or publish.",
        )
      ) {
        setNotice("");
        return;
      }
      setDocument(checked.document);
      setRemovedBlocks([]);
      setPreviousTheme(null);
      setFieldError(null);
      setNotice("Profile JSON imported. Save your draft to keep the changes.");
    } catch (error) {
      setNoticeIsError(true);
      setNotice(error instanceof Error ? error.message : "Could not import JSON.");
    } finally {
      setBusy(null);
    }
  };
  return (
    <Dialog.Root>
      <main className="mx-auto max-w-7xl p-5 pb-28 sm:p-8 sm:pb-28 xl:pb-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm text-muted">
              Your page · {isPublished ? "Published" : "Draft"}
              {isPublished && hasUnpublishedChanges && " · Changes to publish"}
              {hasUnsavedChanges && " · Unsaved changes"}
            </p>
            <h1 className="mt-2 text-3xl font-medium tracking-[-.06em]">Make it yours.</h1>
          </div>
          <div className="flex gap-2">
            <button
              onClick={exportJson}
              className="flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2.5 text-sm"
            >
              <Download size={15} /> Export
            </button>
            <label className="flex cursor-pointer items-center gap-2 rounded-full border border-line bg-surface px-4 py-2.5 text-sm focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink">
              <Upload size={15} /> Import
              <input
                type="file"
                accept="application/json,.json"
                className="sr-only"
                disabled={busy !== null}
                onChange={(event) => {
                  const input = event.currentTarget;
                  void importJson(input.files?.[0]).finally(() => {
                    input.value = "";
                  });
                }}
              />
            </label>
          </div>
        </header>
        {notice && (
          <div
            role={noticeIsError ? "alert" : "status"}
            className={`sticky top-3 z-20 mt-4 flex items-start justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm shadow-lg ${noticeIsError ? "text-danger" : busy ? "text-ink" : "text-success"}`}
          >
            <p className="min-w-0 pt-1">
              {notice}{" "}
              {publishedUrl && !noticeIsError && (
                <a
                  href={publishedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-4"
                >
                  View your page
                </a>
              )}
            </p>
            <button
              type="button"
              onClick={() => setNotice("")}
              aria-label="Dismiss message"
              className="-my-2 -mr-2 grid size-10 shrink-0 place-items-center rounded-lg text-ink hover:bg-surface-raised"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        )}
        <div className="mt-7 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_370px]">
          <section className="space-y-5">
            <article className="rounded-3xl border border-line bg-surface p-5 sm:p-6">
              <h2 className="font-medium">Your details</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <label className="grid gap-1.5 text-sm">
                  Display name
                  <input
                    data-profile-field="displayName"
                    className="editor-input"
                    value={document.profile.displayName}
                    onChange={(e) => patchProfile("displayName", e.target.value)}
                  />
                </label>
                <label className="grid gap-1.5 text-sm">
                  Your linkeh username
                  <input
                    className="editor-input"
                    placeholder="yourname"
                    autoCapitalize="none"
                    autoCorrect="off"
                    autoComplete="off"
                    spellCheck={false}
                    value={username}
                    onChange={(e) =>
                      setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))
                    }
                  />
                  {isPublished && (
                    <span className="text-xs text-muted">
                      Your live address changes when you publish. The old address will stop working,
                      and the new one must still be available.
                    </span>
                  )}
                </label>
                <div className="flex items-center gap-3 sm:col-span-2">
                  {document.profile.avatar ? (
                    <img
                      src={document.profile.avatar}
                      alt="Your avatar"
                      className="size-12 rounded-full object-cover"
                    />
                  ) : (
                    <span className="grid size-12 place-items-center rounded-full bg-surface-raised text-lg">
                      {document.profile.displayName.slice(0, 1)}
                    </span>
                  )}
                  <label className="cursor-pointer rounded-full border border-line px-4 py-2 text-sm focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent">
                    Upload avatar
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                      className="sr-only"
                      disabled={busy !== null}
                      onChange={(event) => {
                        const input = event.currentTarget;
                        void uploadAvatar(input.files?.[0]).finally(() => {
                          input.value = "";
                        });
                      }}
                    />
                  </label>
                  {document.profile.avatar && (
                    <button
                      type="button"
                      disabled={busy !== null}
                      className="text-sm text-danger disabled:opacity-40"
                      onClick={() =>
                        setDocument((current) => ({
                          ...current,
                          profile: { ...current.profile, avatar: null },
                        }))
                      }
                    >
                      Remove
                    </button>
                  )}
                </div>
                <label className="grid gap-1.5 text-sm sm:col-span-2">
                  A little about you
                  <textarea
                    data-profile-field="bio"
                    className="editor-input min-h-20"
                    value={document.profile.bio}
                    onChange={(e) => patchProfile("bio", e.target.value)}
                  />
                </label>
              </div>
            </article>
            <section
              id="blocks"
              className="scroll-mt-6 rounded-3xl border border-line bg-surface-raised p-4 sm:p-5"
            >
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="font-medium">Your blocks</h2>
                  <p className="mt-1 text-xs text-muted">
                    Drag a handle, use the keyboard, or open a block to move it.
                  </p>
                </div>
                <label className="relative flex cursor-pointer items-center gap-2 rounded-full bg-accent px-4 py-2.5 text-sm text-accent-contrast focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink">
                  <Plus size={15} /> Add block
                  <select
                    className="absolute inset-0 size-full cursor-pointer opacity-0"
                    aria-label="Add block"
                    value=""
                    onChange={(e) => {
                      if (e.target.value) addBlock(e.target.value as ProfileBlock["type"]);
                    }}
                  >
                    <option value="">Choose a block</option>
                    {Object.entries(blockRegistry).map(([key, meta]) => (
                      <option key={key} value={key} className="text-ink">
                        {meta.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={({ active, over }) => {
                  if (over && active.id !== over.id)
                    setDocument((current) => {
                      const oldIndex = current.blocks.findIndex((b) => b.id === active.id);
                      const newIndex = current.blocks.findIndex((b) => b.id === over.id);
                      if (oldIndex < 0 || newIndex < 0) return current;
                      return { ...current, blocks: arrayMove(current.blocks, oldIndex, newIndex) };
                    });
                }}
              >
                <SortableContext
                  items={document.blocks.map((block) => block.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="space-y-3">
                    {document.blocks.map((block, index) => (
                      <SortableBlock
                        key={block.id}
                        block={block}
                        theme={document.theme}
                        busy={busy !== null}
                        position={index}
                        total={document.blocks.length}
                        onMove={(direction) => {
                          const destination = index + direction;
                          if (destination < 0 || destination >= document.blocks.length) return;
                          setDocument((current) => {
                            const from = current.blocks.findIndex((item) => item.id === block.id);
                            const to = from + direction;
                            if (from < 0 || to < 0 || to >= current.blocks.length) return current;
                            return { ...current, blocks: arrayMove(current.blocks, from, to) };
                          });
                          setReorderMessage(
                            `${blockRegistry[block.type].label} moved to position ${destination + 1} of ${document.blocks.length}.`,
                          );
                        }}
                        fieldError={fieldError?.blockId === block.id ? fieldError : null}
                        advancedCustomization={initial.advancedCustomization}
                        onChange={(next) => {
                          if (fieldError?.blockId === block.id) setFieldError(null);
                          setDocument((current) => ({
                            ...current,
                            blocks: current.blocks.map((item) =>
                              item.id === next.id ? next : item,
                            ),
                          }));
                        }}
                        onDelete={(restoreFocus) => {
                          pendingUndoFocus.current = restoreFocus;
                          setRemovedBlocks((current) => [
                            ...current,
                            {
                              block,
                              index: document.blocks.findIndex((item) => item.id === block.id),
                            },
                          ]);
                          setDocument((current) => ({
                            ...current,
                            blocks: current.blocks.filter((item) => item.id !== block.id),
                          }));
                        }}
                        onUpload={(file) => uploadAsset(file, block.id)}
                      />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
              <p role="status" className="sr-only">
                {reorderMessage}
              </p>
              {removedBlocks.length > 0 && (
                <div
                  role="status"
                  className="sticky bottom-24 z-20 mt-4 flex items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm text-muted shadow-lg"
                >
                  <span>
                    {removedBlocks.length === 1
                      ? `${blockRegistry[removedBlocks[0].block.type].label} removed.`
                      : `${removedBlocks.length} blocks removed.`}
                  </span>
                  <button
                    type="button"
                    ref={undoButton}
                    className="font-medium text-ink underline underline-offset-4"
                    onClick={(event) => {
                      const removedBlock = removedBlocks.at(-1);
                      if (!removedBlock) return;
                      if (event.detail === 0 && removedBlocks.length === 1)
                        pendingBlockFocus.current = { id: removedBlock.block.id, field: "toggle" };
                      setDocument((current) => {
                        if (current.blocks.some((item) => item.id === removedBlock.block.id))
                          return current;
                        const blocks = [...current.blocks];
                        blocks.splice(Math.max(0, removedBlock.index), 0, removedBlock.block);
                        return { ...current, blocks };
                      });
                      setRemovedBlocks((current) => current.slice(0, -1));
                    }}
                  >
                    Undo{removedBlocks.length > 1 ? " last" : ""}
                  </button>
                </div>
              )}
              {document.blocks.length === 0 && (
                <p className="rounded-2xl border border-dashed border-line p-7 text-center text-sm text-muted">
                  Start with a link or heading using “Add block”.
                </p>
              )}
            </section>
            <article
              id="appearance"
              className="scroll-mt-6 rounded-3xl border border-line bg-surface p-5"
            >
              <h2 className="font-medium">Appearance</h2>
              <p className="mt-2 text-sm text-muted">Choose a starting look for your page.</p>
              <fieldset disabled={busy !== null} className="min-w-0 border-0 p-0">
                <div className="mt-4">
                  <ThemePicker
                    theme={document.theme}
                    onChange={(theme) => {
                      if (sameTheme(theme, document.theme)) return;
                      setPreviousTheme(document.theme);
                      setDocument((current) => ({ ...current, theme }));
                    }}
                  />
                </div>
                {previousTheme && (
                  <div
                    className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-surface-raised px-4 py-3 text-sm text-muted"
                    role="status"
                  >
                    <span>Look changed.</span>
                    <button
                      type="button"
                      className="font-medium text-ink underline underline-offset-4"
                      onClick={() => {
                        setDocument((current) => ({ ...current, theme: previousTheme }));
                        setPreviousTheme(null);
                      }}
                    >
                      Restore previous look
                    </button>
                  </div>
                )}
                {!initial.advancedCustomization && (
                  <p className="mt-2 text-xs text-muted">
                    Advanced themes are a Pro feature.{" "}
                    <Link href="/dashboard/billing">View plans</Link>
                  </p>
                )}
                <div className="mt-4 grid grid-cols-3 gap-3">
                  {(["background", "foreground", "accent"] as const).map((key) => (
                    <label key={key} className="grid gap-2 text-xs capitalize text-muted">
                      {key}
                      <input
                        type="color"
                        disabled={!initial.advancedCustomization}
                        className="h-10 w-full cursor-pointer rounded-lg border-0 bg-transparent"
                        value={document.theme[key]}
                        onChange={(e) =>
                          setDocument((current) => ({
                            ...current,
                            theme: { ...current.theme, [key]: e.target.value },
                          }))
                        }
                      />
                    </label>
                  ))}
                </div>
                <label className="mt-4 grid gap-2 text-sm">
                  Button shape
                  <select
                    className="editor-input"
                    disabled={!initial.advancedCustomization}
                    value={document.theme.buttonStyle}
                    onChange={(e) =>
                      setDocument((current) => ({
                        ...current,
                        theme: {
                          ...current.theme,
                          buttonStyle: e.target.value as ProfileDocument["theme"]["buttonStyle"],
                        },
                      }))
                    }
                  >
                    <option value="rounded">Rounded</option>
                    <option value="pill">Pill</option>
                    <option value="square">Square</option>
                  </select>
                </label>
                <label className="mt-4 grid gap-2 text-sm">
                  Typography
                  <select
                    className="editor-input"
                    disabled={!initial.advancedCustomization}
                    value={document.theme.font}
                    onChange={(e) =>
                      setDocument((current) => ({
                        ...current,
                        theme: {
                          ...current.theme,
                          font: e.target.value as ProfileDocument["theme"]["font"],
                        },
                      }))
                    }
                  >
                    <option value="system">System</option>
                    <option value="serif">Serif</option>
                    <option value="mono">Monospace</option>
                  </select>
                </label>
              </fieldset>
            </article>
            <div className="sticky bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 flex items-center justify-end gap-2 rounded-2xl border border-line bg-surface p-2 shadow-lg">
              <Dialog.Trigger className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-medium text-ink hover:bg-surface-raised sm:text-sm xl:hidden">
                <Eye size={16} aria-hidden="true" /> Preview
              </Dialog.Trigger>
              <button
                disabled={busy !== null}
                onClick={() => void save(false)}
                className="min-h-11 flex-1 rounded-xl border border-line bg-surface px-2 text-xs font-medium disabled:opacity-50 sm:px-5 sm:text-sm xl:flex-none"
              >
                {busy === "save" ? "Saving…" : "Save draft"}
              </button>
              <button
                disabled={busy !== null}
                onClick={() => void save(true)}
                className="min-h-11 flex-1 rounded-xl bg-accent px-2 text-xs font-medium text-accent-contrast disabled:opacity-50 sm:px-5 sm:text-sm xl:flex-none"
              >
                {busy === "publish" ? "Publishing…" : "Publish"}
              </button>
            </div>
          </section>
          <aside aria-label="Live page preview" className="hidden xl:sticky xl:top-6 xl:block">
            <div className="mx-auto max-w-[370px] rounded-[2.4rem] border border-line bg-surface p-3">
              <div className="mb-3 flex items-center justify-between px-3 pt-2 text-[10px] font-medium tracking-wide text-muted">
                <span>LIVE PREVIEW</span>
                <span className="rounded-full bg-surface-raised px-2 py-1">MOBILE</span>
              </div>
              <div className="overflow-hidden rounded-[1.8rem]">
                <PublicProfile
                  preview
                  profile={{ username, document, publishedAt: null, analyticsEnabled: false }}
                  marketingHref="#"
                />
              </div>
            </div>
            <p className="mt-3 text-center text-xs text-muted">
              Your current edits, before publishing
            </p>
          </aside>
        </div>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-40 bg-black/70" />
          <Dialog.Popup className="fixed inset-0 z-50 flex h-[100dvh] flex-col bg-canvas text-ink outline-none">
            <div className="flex shrink-0 items-center justify-between border-b border-line px-5 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
              <div>
                <Dialog.Title className="text-sm font-medium">Your page preview</Dialog.Title>
                <Dialog.Description className="mt-0.5 text-xs text-muted">
                  Your current edits, before publishing. Links are inactive in this preview.
                </Dialog.Description>
              </div>
              <Dialog.Close
                aria-label="Close preview"
                className="grid size-11 place-items-center rounded-full border border-line text-ink active:bg-surface-raised"
              >
                <X size={18} aria-hidden="true" />
              </Dialog.Close>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
              <div className="mx-auto max-w-[430px] overflow-hidden rounded-[1.8rem] border border-line">
                <PublicProfile
                  preview
                  profile={{ username, document, publishedAt: null, analyticsEnabled: false }}
                  marketingHref="#"
                />
              </div>
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </main>
    </Dialog.Root>
  );
}
