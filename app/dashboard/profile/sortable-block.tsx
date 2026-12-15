"use client";

import { useEffect, useState, useRef } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import ChevronDown from "lucide-react/icons/chevron-down";
import GripVertical from "lucide-react/icons/grip-vertical";
import Copy from "lucide-react/icons/copy";
import MoreHorizontal from "lucide-react/icons/ellipsis";
import ArrowUp from "lucide-react/icons/arrow-up";
import ArrowDown from "lucide-react/icons/arrow-down";
import Trash2 from "lucide-react/icons/trash";
import Link2 from "lucide-react/icons/link-2";
import Type from "lucide-react/icons/type";
import AlignLeft from "lucide-react/icons/text-align-start";
import ImageIcon from "lucide-react/icons/image";
import Share2 from "lucide-react/icons/share-2";
import type { ProfileBlock, ProfileDocument } from "@/lib/profile/schema";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { blockRegistry } from "@/lib/profile/registry";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { VisualChoices } from "@/components/ui/visual-choices";
import { ColorField } from "@/components/ui/color-field";
import { blockShapeChoices, alignmentChoices } from "@/components/editor-choice-previews";
import { LinkIcon } from "@/components/link-icon";
import { SocialIcon, socialPlatformNames } from "@/components/social-icon";
import { SOCIAL_PLATFORMS } from "@/lib/profile/social-platforms";
import { SelectField } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { socialPost } from "@/lib/profile/social-post";
import { normalizeWebAddress } from "@/lib/profile/url";
import { useLinkTitle } from "@/lib/client/use-link-title";
import { LinkStyleControls } from "./link-style-controls";
import { groupLinkStyle, resolveGlassSettings } from "@/lib/profile/theme";
import { GlassSettingsControls } from "@/components/glass-settings";

export function SortableBlock({
  block,
  selection,
  setSelection,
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
  onDuplicate,
  mainLinkStyle,
  linkGroups,
}: {
  block: ProfileBlock;
  setSelection: (value: null) => void;
  selection: { id: string; field: string } | null;
  mainLinkStyle?: ProfileDocument["mainLinkStyle"];
  linkGroups: NonNullable<ProfileDocument["linkGroups"]>;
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
  onDuplicate: () => void;
}) {
  const Icon = { link: Link2, heading: Type, text: AlignLeft, image: ImageIcon, socials: Share2 }[
    block.type
  ];
  const [pendingDelete, setPendingDelete] = useState<
    { kind: "block" } | { kind: "social"; index: number } | null
  >(null);
  const menuRef = useRef<HTMLButtonElement>(null);
  const [blockTab, setBlockTab] = useState("content");
  const titleStatus = useLinkTitle(
    block.type === "link" ? block.data.url : "",
    block.type === "link" ? block.data.title : "",
    (title) => {
      if (block.type === "link" && !block.data.title.trim())
        onChange({ ...block, data: { ...block.data, title } });
    },
  );
  const hasShape = ["link", "image", "socials"].includes(block.type);
  const hasAccent = block.type === "link" || block.type === "socials";
  const summary =
    block.type === "link"
      ? block.data.title.trim() || "Untitled link"
      : block.type === "heading" || block.type === "text"
        ? block.data.text.trim() || (block.type === "heading" ? "Untitled heading" : "Empty text")
        : block.type === "image"
          ? block.data.caption?.trim() || (block.data.src ? "Image" : "Add an image")
          : block.data.items
              .map((item) => item.label?.trim() || socialPlatformNames[item.platform])
              .join(", ") || "Social links";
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
    if (!selection) return;
    setBlockTab("content");
    setExpanded(true);
    const frame = requestAnimationFrame(() => {
      const row = window.document.querySelector<HTMLElement>(
        `[data-block-id="${window.CSS.escape(selection.id)}"]`,
      );
      const target = row?.querySelector<HTMLElement>(
        `[data-editor-field="${window.CSS.escape(selection.field)}"]`,
      );
      (target || row?.querySelector<HTMLElement>('[data-editor-field="toggle"]'))?.focus({
        preventScroll: true,
      });
      (target || row)?.scrollIntoView({ block: "center" });
      setSelection(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [selection, setSelection]);
  useEffect(() => {
    if (!fieldError) return;
    setBlockTab("content");
    if (!expanded) {
      setExpanded(true);
      return;
    }

    requestAnimationFrame(() =>
      window.document
        .querySelector<HTMLElement>(
          `[data-block-id="${window.CSS.escape(block.id)}"] [data-editor-field="${window.CSS.escape(fieldError.field)}"]`,
        )
        ?.focus(),
    );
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
      className={`min-w-0 rounded-2xl border border-line bg-surface px-3 py-2 sm:p-4 ${isDragging ? "z-10 shadow-xl" : ""}`}
    >
      <div className="flex items-center gap-2 max-sm:-mx-2 max-sm:gap-1">
        <button
          type="button"
          aria-label={`Reorder ${blockRegistry[block.type].label}: ${summary}`}
          className="grid size-11 shrink-0 cursor-grab touch-none place-items-center rounded-lg text-muted-foreground hover:bg-surface-raised active:cursor-grabbing"
          {...attributes}
          {...listeners}
        >
          <GripVertical size={16} />
        </button>
        <Button
          variant="ghost"
          type="button"
          data-editor-field="toggle"
          aria-expanded={expanded}
          aria-controls={`block-content-${block.id}`}
          onClick={() => setExpanded((value) => !value)}
          className="min-h-11 min-w-0 flex-1 !justify-start !gap-1 sm:!gap-3 rounded-lg !px-0 text-left"
        >
          {block.type !== "socials" && (
            <span className="hidden min-[420px]:grid size-9 shrink-0 place-items-center rounded-lg bg-surface-raised text-muted-foreground">
              {block.type === "link" ? (
                <LinkIcon
                  url={block.data.url}
                  className="grid size-9 place-items-center rounded-lg text-xs font-medium"
                />
              ) : (
                <Icon size={17} aria-hidden="true" />
              )}
            </span>
          )}
          {block.type === "socials" ? (
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium">
                {block.data.items.map((item, index) => (
                  <span
                    key={`${item.platform}-${index}`}
                    className="inline-flex min-w-0 items-center gap-1.5"
                  >
                    <SocialIcon platform={item.platform} label={item.label} />
                    <span className="truncate">
                      {item.label?.trim() || socialPlatformNames[item.platform]}
                    </span>
                  </span>
                ))}
              </span>
              <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                {block.data.items.length === 1 ? "Social profile" : "Social profiles"}
                {block.enabled ? "" : " · Hidden"}
              </span>
            </span>
          ) : (
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{summary}</span>
              <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                {block.type === "link" && block.data.url
                  ? block.data.url.replace(/^https?:\/\//, "").replace(/\/$/, "")
                  : blockRegistry[block.type].label}
                {block.enabled ? "" : " · Hidden"}
              </span>
            </span>
          )}
          <ChevronDown
            size={17}
            aria-hidden="true"
            className={`shrink-0 ${expanded ? "rotate-180" : ""}`}
          />
        </Button>
        <label className="flex min-h-11 shrink-0 items-center gap-2 text-xs text-muted-foreground">
          <span className="sr-only sm:not-sr-only">Visible</span>
          <Switch
            checked={block.enabled}
            disabled={busy}
            onCheckedChange={(enabled) => onChange({ ...block, enabled })}
          />
        </label>
        <DropdownMenu>
          <DropdownMenuTrigger
            ref={menuRef}
            disabled={busy}
            aria-label={`Actions for ${summary}`}
            className="grid size-11 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-surface-raised"
          >
            <MoreHorizontal size={18} aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onClick={onDuplicate}>
              <Copy size={15} />
              Duplicate
            </DropdownMenuItem>
            <DropdownMenuItem disabled={position === 0} onClick={() => onMove(-1)}>
              <ArrowUp size={15} />
              Move up
            </DropdownMenuItem>
            <DropdownMenuItem disabled={position === total - 1} onClick={() => onMove(1)}>
              <ArrowDown size={15} />
              Move down
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-danger data-highlighted:bg-danger/10"
              onClick={() => setPendingDelete({ kind: "block" })}
            >
              <Trash2 size={15} />
              Delete block
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div
        id={`block-content-${block.id}`}
        hidden={!expanded}
        className="mt-1 border-t border-line pt-3 pb-2 sm:mt-3 sm:pt-4"
      >
        <Tabs value={blockTab} onValueChange={(value) => setBlockTab(String(value))}>
          <TabsList aria-label="Block settings">
            <TabsTrigger value="content">Content</TabsTrigger>
            <TabsTrigger value="style">Style</TabsTrigger>
          </TabsList>
          <TabsContent value="content" keepMounted className="pt-4">
            {block.type === "link" ? (
              <div className="grid gap-3">
                <label className="grid gap-1.5 text-xs text-muted-foreground">
                  Title
                  <Input
                    {...fieldProps("title")}
                    aria-label="Link title"
                    placeholder="Link title"
                    value={block.data.title}
                    onChange={(e) => updateText("title", e.target.value)}
                  />
                </label>
                {titleStatus !== "idle" && (
                  <p role="status" className="text-xs text-muted-foreground">
                    {titleStatus === "checking"
                      ? "Looking for the page title…"
                      : "Couldn’t fetch the title. Enter one above."}
                  </p>
                )}
                <label className="grid gap-1.5 text-xs text-muted-foreground">
                  Web address
                  <Input
                    {...fieldProps("url")}
                    aria-label="Link web address"
                    type="url"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    placeholder="https://example.com"
                    value={block.data.url}
                    onChange={(e) => updateText("url", e.target.value)}
                    onBlur={(e) => {
                      const normalized = normalizeWebAddress(e.target.value);
                      if (normalized !== block.data.url) updateText("url", normalized);
                    }}
                  />
                </label>
                {linkGroups.length > 0 && (
                  <div className="grid gap-1.5 text-xs text-muted-foreground">
                    <span>Link group</span>
                    <SelectField
                      aria-label="Link group"
                      disabled={busy}
                      value={`group:${block.data.groupId ?? ""}`}
                      options={[
                        { value: "group:", label: "Main" },
                        ...linkGroups.map((group) => ({
                          value: `group:${group.id}`,
                          label: group.name,
                        })),
                      ]}
                      onValueChange={(value) =>
                        onChange({
                          ...block,
                          data: { ...block.data, groupId: value.slice(6) || undefined },
                        })
                      }
                    />
                  </div>
                )}
                <label className="grid gap-1.5 text-xs text-muted-foreground sm:col-span-2">
                  Description (optional)
                  <Input
                    {...fieldProps("description")}
                    aria-label="Link description (optional)"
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
                <div className="grid gap-3 rounded-xl border border-line p-3 sm:col-span-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="grid gap-1">
                      <span className="text-sm font-medium">Copy a post link to unlock</span>
                      <p className="text-xs leading-5 text-muted-foreground">
                        {block.data.promoCode
                          ? "Remove the promo code to use a post instead."
                          : "Visitors open your post, copy its link and paste it here to continue."}
                      </p>
                    </div>
                    <Switch
                      aria-label="Copy a post link to unlock"
                      checked={block.data.unlockPost !== undefined}
                      disabled={busy || !!block.data.promoCode}
                      onCheckedChange={(checked) =>
                        onChange({
                          ...block,
                          data: { ...block.data, unlockPost: checked ? "" : undefined },
                        })
                      }
                    />
                  </div>
                  {block.data.unlockPost !== undefined && (
                    <label className="grid gap-1.5 text-xs text-muted-foreground">
                      Post URL
                      <Input
                        {...fieldProps("unlockPost")}
                        type="url"
                        placeholder="Full X, Instagram or TikTok post URL"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        maxLength={2048}
                        value={block.data.unlockPost}
                        onChange={(e) => updateText("unlockPost", e.target.value)}
                        onBlur={(e) => {
                          const url = normalizeWebAddress(e.target.value);
                          if (url !== block.data.unlockPost) updateText("unlockPost", url);
                        }}
                      />
                      {block.data.unlockPost &&
                        !socialPost(normalizeWebAddress(block.data.unlockPost)) && (
                          <span className="text-danger">
                            Open the post in a browser and use its full address, not a short link or
                            profile.
                          </span>
                        )}
                      <span className="leading-5">
                        Linkeh requires a matching post and a share indicator. Clean links won’t
                        work. This can’t verify engagement or protect private content.
                      </span>
                    </label>
                  )}
                </div>
                {block.data.unlockPost === undefined && (
                  <label className="grid gap-1.5 text-xs text-muted-foreground sm:col-span-2">
                    Promo code (optional)
                    <Input
                      {...fieldProps("promoCode")}
                      aria-label="Promo code (optional)"
                      placeholder="Add a code visitors can copy before opening this link"
                      maxLength={100}
                      value={block.data.promoCode ?? ""}
                      onChange={(e) =>
                        onChange({
                          ...block,
                          data: { ...block.data, promoCode: e.target.value || undefined },
                        })
                      }
                    />
                    <span className="leading-5">
                      Visitors will need to copy this code before they can continue to the link.
                    </span>
                  </label>
                )}
              </div>
            ) : null}
            {block.type === "heading" || block.type === "text" ? (
              <div className="grid gap-2">
                <label className="grid gap-1.5 text-xs text-muted-foreground">
                  {block.type === "heading" ? "Heading" : "Text"}
                  <Textarea
                    {...fieldProps("text")}
                    aria-label={blockRegistry[block.type].label}
                    className="editor-input min-h-20"
                    placeholder={block.type === "heading" ? "Add a heading" : "Write something…"}
                    value={block.data.text}
                    onChange={(e) => updateText("text", e.target.value)}
                  />
                </label>
                {block.type === "heading" && linkGroups.length > 0 && (
                  <div className="grid gap-1.5 text-xs text-muted-foreground">
                    <span>Group</span>
                    <SelectField
                      aria-label="Heading group"
                      disabled={busy}
                      value={`group:${block.data.groupId ?? ""}`}
                      options={[
                        { value: "group:", label: "Main" },
                        ...linkGroups.map((group) => ({
                          value: `group:${group.id}`,
                          label: group.name,
                        })),
                      ]}
                      onValueChange={(value) =>
                        onChange({
                          ...block,
                          data: { ...block.data, groupId: value.slice(6) || undefined },
                        })
                      }
                    />
                  </div>
                )}
                {block.type === "heading" && (
                  <div className="grid gap-3">
                    <h4 className="text-sm font-medium">Heading size</h4>
                    <VisualChoices
                      label="Heading size"
                      columns={2}
                      value={String(block.data.level)}
                      onValueChange={(value) =>
                        onChange({
                          ...block,
                          data: { ...block.data, level: Number(value) as 2 | 3 },
                        })
                      }
                      options={[
                        {
                          value: "2",
                          label: "Heading",
                          preview: <span className="text-xl font-semibold">Heading</span>,
                        },
                        {
                          value: "3",
                          label: "Subheading",
                          preview: <span className="text-base font-semibold">Heading</span>,
                        },
                      ]}
                    />
                  </div>
                )}
              </div>
            ) : null}
            {block.type === "image" ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1.5 text-xs text-muted-foreground">
                  Image address
                  <Input
                    {...fieldProps("src")}
                    aria-label="Image address"
                    type="url"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    placeholder="Image URL"
                    value={block.data.src}
                    onChange={(e) => updateText("src", e.target.value)}
                    onBlur={(e) => {
                      const normalized = normalizeWebAddress(e.target.value);
                      if (normalized !== block.data.src) updateText("src", normalized);
                    }}
                  />
                </label>
                <label className="grid gap-1.5 text-xs text-muted-foreground">
                  Image description
                  <Input
                    {...fieldProps("alt")}
                    aria-label="Image description"
                    aria-describedby={
                      fieldError?.field === "alt"
                        ? `image-help-${block.id} ${errorId}`
                        : `image-help-${block.id}`
                    }
                    placeholder="Describe the image"
                    value={block.data.alt}
                    onChange={(e) => updateText("alt", e.target.value)}
                  />
                  <span id={`image-help-${block.id}`}>
                    Describe the image for screen readers, or leave empty if decorative.
                  </span>
                </label>
                <label className="grid gap-1.5 text-xs text-muted-foreground">
                  Link destination (optional)
                  <Input
                    {...fieldProps("href")}
                    aria-label="Link destination (optional)"
                    type="url"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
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
                        onChange({
                          ...block,
                          data: { ...block.data, href: normalized || undefined },
                        });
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
                  <label className="grid gap-1.5 text-xs text-muted-foreground sm:col-span-2">
                    Caption
                    <Input
                      {...fieldProps("caption")}
                      aria-label="Image caption"
                      placeholder="Caption"
                      value={block.data.caption}
                      onChange={(e) =>
                        onChange({ ...block, data: { ...block.data, caption: e.target.value } })
                      }
                    />
                  </label>
                )}
                {block.data.caption === undefined && (
                  <Button
                    variant="ghost"
                    type="button"
                    className="justify-start text-xs text-accent"
                    onClick={() => onChange({ ...block, data: { ...block.data, caption: "" } })}
                  >
                    Add caption
                  </Button>
                )}
              </div>
            ) : null}

            {block.type === "socials" ? (
              <div className="space-y-2">
                {block.data.items.map((item, index) => (
                  <div
                    key={`${block.id}-${index}`}
                    className="grid gap-3 rounded-lg border border-line p-3 sm:grid-cols-2"
                  >
                    <label className="grid gap-1.5 text-xs text-muted-foreground">
                      Platform
                      <SelectField
                        aria-label="Social platform"

                        value={item.platform}
                        onValueChange={(value) =>
                          onChange({
                            ...block,
                            data: {
                              items: block.data.items.map((entry, i) =>
                                i === index
                                  ? { ...entry, platform: value as typeof entry.platform }
                                  : entry,
                              ),
                            },
                          })
                        }
                        options={SOCIAL_PLATFORMS.map((platform) => ({
                          value: platform,
                          label: socialPlatformNames[platform] || "Website",
                          icon: <SocialIcon platform={platform} />,
                        }))}
                      />
                    </label>
                    <label className="grid gap-1.5 text-xs text-muted-foreground">
                      Web address
                      <Input
                        {...fieldProps(`items.${index}.url`)}
                        aria-label={`Web address for ${item.platform}`}
                        type="url"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}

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
                    <label className="grid gap-1.5 text-xs text-muted-foreground">
                      Label (optional)
                      <Input
                        {...fieldProps(`items.${index}.label`)}
                        aria-label="Social label (optional)"

                        placeholder="Optional label"
                        value={item.label ?? ""}
                        onChange={(e) =>
                          onChange({
                            ...block,
                            data: {
                              items: block.data.items.map((entry, i) =>
                                i === index
                                  ? { ...entry, label: e.target.value || undefined }
                                  : entry,
                              ),
                            },
                          })
                        }
                      />
                    </label>
                    <Button
                      variant="destructive-ghost"
                      type="button"
                      aria-label={`Remove ${item.platform} link`}
                      disabled={block.data.items.length <= 1}
                      onClick={() => setPendingDelete({ kind: "social", index })}
                      className="min-h-11 px-2 text-sm sm:self-end"
                    >
                      ×
                    </Button>
                  </div>
                ))}
                <Button
                  variant="secondary"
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
                </Button>
              </div>
            ) : null}
            {fieldError && (
              <p id={errorId} role="alert" className="mt-3 text-sm text-danger">
                {fieldError.message}
              </p>
            )}
          </TabsContent>
          <TabsContent value="style" keepMounted className="pt-4">
            {!advancedCustomization && (
              <p className="mb-3 text-xs text-muted-foreground">
                Save your page to unlock block styling.
              </p>
            )}
            {block.type === "link" ? (
              <LinkStyleControls
                theme={theme}
                value={block.style}
                inherited={groupLinkStyle({ linkGroups, mainLinkStyle }, block.data.groupId)}
                disabled={busy || !advancedCustomization}
                onChange={(style) => onChange({ ...block, style })}
              />
            ) : (
              <fieldset disabled={!advancedCustomization} className="space-y-5">
                <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(min(100%,145px),1fr))]">
                  <ColorField
                    label="Background"
                    value={block.style.background ?? theme.background}
                    disabled={!advancedCustomization}
                    onChange={(color) =>
                      onChange({ ...block, style: { ...block.style, background: color } })
                    }
                  />
                  <ColorField
                    label="Text"
                    value={block.style.foreground ?? theme.foreground}
                    disabled={!advancedCustomization}
                    onChange={(color) =>
                      onChange({ ...block, style: { ...block.style, foreground: color } })
                    }
                  />
                  {hasAccent && (
                    <ColorField
                      label="Accent"
                      value={block.style.accent ?? theme.accent}
                      disabled={!advancedCustomization}
                      onChange={(color) =>
                        onChange({ ...block, style: { ...block.style, accent: color } })
                      }
                    />
                  )}
                </div>
                {hasShape && (
                  <div className="space-y-3">
                    <h4 className="text-sm font-medium">
                      {block.type === "image"
                        ? "Image corners"
                        : block.type === "socials"
                          ? "Icon shape"
                          : "Link shape"}
                    </h4>
                    <VisualChoices
                      label="Block shape"
                      options={blockShapeChoices(theme.buttonStyle)}
                      value={block.style.radius ?? ""}
                      disabled={!advancedCustomization}
                      onValueChange={(value) => {
                        const style = { ...block.style };
                        if (value)
                          style.radius = value as NonNullable<ProfileBlock["style"]["radius"]>;
                        else delete style.radius;
                        onChange({ ...block, style });
                      }}
                    />
                  </div>
                )}
                {block.type === "socials" && (
                  <div className="space-y-3 border-t border-line pt-4">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <h4 className="text-sm font-medium">Liquid glass</h4>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Override the page settings for this block.
                        </p>
                      </div>
                      <Switch
                        aria-label="Override page glass settings"
                        checked={Boolean(block.style.glass)}
                        disabled={!advancedCustomization}
                        onCheckedChange={(checked) => {
                          const style = { ...block.style };
                          if (checked) style.glass = { ...resolveGlassSettings(theme) };
                          else delete style.glass;
                          onChange({ ...block, style });
                        }}
                      />
                    </div>
                    {block.style.glass && (
                      <GlassSettingsControls
                        value={block.style.glass}
                        disabled={!advancedCustomization}
                        onChange={(glass) =>
                          onChange({ ...block, style: { ...block.style, glass } })
                        }
                      />
                    )}
                  </div>
                )}
                <div className="space-y-3">
                  <h4 className="text-sm font-medium">
                    {block.type === "image" ? "Caption alignment" : "Alignment"}
                  </h4>
                  <VisualChoices
                    label="Block alignment"
                    options={alignmentChoices}
                    columns={4}
                    value={block.style.alignment ?? ""}
                    disabled={!advancedCustomization}
                    onValueChange={(value) => {
                      const style = { ...block.style };
                      if (value)
                        style.alignment = value as NonNullable<ProfileBlock["style"]["alignment"]>;
                      else delete style.alignment;
                      onChange({ ...block, style });
                    }}
                  />
                </div>
                <Button
                  variant="ghost"
                  type="button"
                  disabled={Object.keys(block.style).length === 0}
                  className="text-xs text-muted-foreground"
                  onClick={() => onChange({ ...block, style: {} })}
                >
                  Reset to page appearance
                </Button>
              </fieldset>
            )}
          </TabsContent>
        </Tabs>
      </div>
      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title={pendingDelete?.kind === "social" ? "Remove social link?" : "Delete this block?"}
        description={
          pendingDelete?.kind === "social"
            ? "This removes the social link from your draft. Publish your page to update the live version."
            : `“${summary}” will be removed from your draft. You can undo the deletion before leaving the editor. Your live page changes when you publish.`
        }
        actionLabel={pendingDelete?.kind === "social" ? "Remove link" : "Delete block"}
        disabled={busy}
        returnFocus={menuRef}
        onConfirm={() => {
          if (pendingDelete?.kind === "block") onDelete(true);
          else if (pendingDelete?.kind === "social" && block.type === "socials")
            onChange({
              ...block,
              data: { items: block.data.items.filter((_, index) => index !== pendingDelete.index) },
            });
        }}
      />
    </article>
  );
}
