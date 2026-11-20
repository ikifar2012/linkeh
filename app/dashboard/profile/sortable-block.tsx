"use client";

import { useEffect, useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronDown, GripVertical } from "lucide-react";
import type { ProfileBlock, ProfileDocument } from "@/lib/profile/schema";
import { blockRegistry } from "@/lib/profile/registry";
import { normalizeWebAddress } from "@/lib/profile/url";

export function SortableBlock({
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
    if (!fieldError) return;
    if (!expanded) {
      setExpanded(true);
      return;
    }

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
                    aria-label={`Web address for ${item.platform}`}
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
                  aria-label={`Remove ${item.platform} link`}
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
