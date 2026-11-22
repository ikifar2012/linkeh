"use client";

import { useEffect, useRef, useState } from "react";
import { useUnsavedChangesWarning } from "../use-unsaved-changes-warning";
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
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { Dialog } from "@base-ui/react/dialog";
import {
  profileDocumentV1Schema,
  profileExceedsWriteLimit,
  PROFILE_SIZE_ERROR,
  type ProfileBlock,
  type ProfileDocument,
} from "@/lib/profile/schema";
import { blockRegistry } from "@/lib/profile/registry";
import { creatorAddress } from "@/lib/profile/address";
import { sameTheme } from "@/lib/profile/theme";
import {
  Download,
  Eye,
  Plus,
  Upload,
  X,
  Link2,
  Type,
  AlignLeft,
  ImageIcon,
  Share2,
  UserRound,
  Palette,
  Layers,
  ExternalLink,
} from "lucide-react";
import { publishProfile, saveProfile, validateImportedProfile } from "./actions";
import { optimizeImageForUpload } from "@/lib/client/image-optimizer";
import { PublicProfile } from "@/components/public-profile";
import { VisualChoices } from "@/components/ui/visual-choices";
import { ColorField } from "@/components/ui/color-field";
import { pageShapeChoices, fontChoices } from "@/components/editor-choice-previews";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { LinktreeImportDialog, type ImportedSelection } from "@/components/linktree-import-dialog";
import { Button } from "@/components/ui/button";
import { ProfileImagePicker } from "@/components/profile-image-picker";
import { ProfileJsonHelp } from "@/components/profile-json-help";
import { FaviconPicker } from "@/components/favicon-picker";
import { ThemePicker } from "@/components/theme-picker";
import { SortableBlock } from "./sortable-block";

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
    publishedUsername?: string | null;
    document: ProfileDocument;
    revision: number;
    advancedCustomization: boolean;
    published: boolean;
    hasUnpublishedChanges: boolean;
  };
}) {
  const [pendingImport, setPendingImport] = useState<ProfileDocument | null>(null);
  const [removeAvatarOpen, setRemoveAvatarOpen] = useState(false);
  const [section, setSection] = useState("details");
  useEffect(() => {
    const sync = () => {
      const hash = window.location.hash.slice(1);
      setSection(hash === "blocks" || hash === "appearance" ? hash : "details");
    };
    sync();
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
    };
  }, []);
  const selectSection = (next: string) => {
    setSection(next);
    window.history.replaceState(window.history.state, "", `#${next}`);
    window.dispatchEvent(new Event("hashchange"));
  };
  const blockIcons = {
    link: Link2,
    heading: Type,
    text: AlignLeft,
    image: ImageIcon,
    socials: Share2,
  };
  const [showLibrary, setShowLibrary] = useState(initial.document.blocks.length === 0);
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
  const username = initial.username;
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
  useUnsavedChangesWarning(hasUnsavedChanges);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const patchProfile = (field: "displayName" | "bio", value: string) =>
    setDocument((current) => ({ ...current, profile: { ...current.profile, [field]: value } }));
  const addBlock = (type: ProfileBlock["type"]) => {
    selectSection("blocks");
    setShowLibrary(false);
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
  const applyLinktreeImport = (selection: ImportedSelection): string | null => {
    const next = {
      ...document,
      profile: { ...document.profile, ...selection.profile },
      blocks: [...document.blocks, ...selection.blocks],
    };
    if (profileExceedsWriteLimit(next)) return PROFILE_SIZE_ERROR;
    if (!selection.blocks.length && !selection.profile)
      return "Select at least one item to import.";
    if (selection.blocks[0])
      pendingBlockFocus.current = { id: selection.blocks[0].id, field: "toggle" };
    setDocument(next);
    selectSection("blocks");
    setShowLibrary(false);
    setNoticeIsError(false);
    setNotice("Linktree content added to your draft. Save your draft to keep it.");
    setFieldError(null);
    return null;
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
        selectSection("blocks");
        setFieldError({ blockId: block.id, field, message });
        const target = window.document.querySelector<HTMLElement>(
          `[data-block-id="${window.CSS.escape(block.id)}"] [data-editor-field="${window.CSS.escape(field)}"]`,
        );
        target?.focus();
      } else {
        setFieldError(null);
        const target = issue?.path[0] === "profile" ? issue.path[1] : undefined;
        if (typeof target === "string") {
          selectSection("details");
          requestAnimationFrame(() =>
            window.document
              .querySelector<HTMLElement>(`[data-profile-field="${window.CSS.escape(target)}"]`)
              ?.focus(),
          );
        }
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
  const uploadAsset = async (
    file?: File,
    blockId?: string,
    target: "avatar" | "favicon" = "avatar",
  ): Promise<string | null> => {
    if (!file) return null;
    setBusy("upload");
    setNotice("Uploading image…");
    setPublishedUrl("");
    setNoticeIsError(false);
    try {
      const optimized =
        target === "favicon" && !blockId ? file : await optimizeImageForUpload(file);
      const form = new FormData();
      form.set("file", optimized);
      const response = await fetch("/api/assets", { method: "POST", body: form });
      const result = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !result.url) throw new Error(result.error ?? "Could not upload image.");
      if (!blockId)
        setDocument((current) => ({
          ...current,
          profile: { ...current.profile, [target]: result.url! },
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
      setPendingImport(checked.document);
      setNotice("");
    } catch (error) {
      setNoticeIsError(true);
      setNotice(error instanceof Error ? error.message : "Could not import JSON.");
    } finally {
      setBusy(null);
    }
  };
  const renderBlockGroup = (group: "content" | "socials") => {
    const belongsToGroup = (block: ProfileBlock) =>
      group === "socials" ? block.type === "socials" : block.type !== "socials";
    const blocks = document.blocks.filter(belongsToGroup);
    const title = group === "socials" ? "Social links" : "Links and content";
    const reorderGroup = (ordered: ProfileBlock[]) => {
      let index = 0;
      setDocument((current) => ({
        ...current,
        blocks: current.blocks.map((block) => (belongsToGroup(block) ? ordered[index++] : block)),
      }));
    };
    return (
      <section
        aria-label={title}
        className="mb-6 rounded-2xl border border-line bg-surface/40 p-4 sm:p-5"
      >
        <h3 className="mb-3 text-sm font-semibold">{title}</h3>
        {blocks.length > 0 ? (
          <DndContext
            id={`profile-${group}`}
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={({ active, over }) => {
              if (!over || active.id === over.id) return;
              const oldIndex = blocks.findIndex((block) => block.id === active.id);
              const newIndex = blocks.findIndex((block) => block.id === over.id);
              if (oldIndex >= 0 && newIndex >= 0)
                reorderGroup(arrayMove(blocks, oldIndex, newIndex));
            }}
          >
            <SortableContext
              items={blocks.map((block) => block.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-3">
                {blocks.map((block, index) => (
                  <SortableBlock
                    key={block.id}
                    block={block}
                    theme={document.theme}
                    busy={busy !== null}
                    position={index}
                    total={blocks.length}
                    onDuplicate={() => {
                      const duplicate = {
                        ...structuredClone(block),
                        id: newBlock(block.type).id,
                      };
                      setDocument((current) => {
                        const next = [...current.blocks];
                        const blockIndex = next.findIndex((item) => item.id === block.id);
                        next.splice(blockIndex + 1, 0, duplicate);
                        return { ...current, blocks: next };
                      });
                      pendingBlockFocus.current = { id: duplicate.id, field: "toggle" };
                    }}
                    onMove={(direction) => {
                      const destination = index + direction;
                      if (destination < 0 || destination >= blocks.length) return;
                      reorderGroup(arrayMove(blocks, index, destination));
                      setReorderMessage(
                        `${blockRegistry[block.type].label} moved to position ${destination + 1} of ${blocks.length}.`,
                      );
                    }}
                    fieldError={fieldError?.blockId === block.id ? fieldError : null}
                    advancedCustomization={initial.advancedCustomization}
                    onChange={(next) => {
                      if (fieldError?.blockId === block.id) setFieldError(null);
                      setDocument((current) => ({
                        ...current,
                        blocks: current.blocks.map((item) => (item.id === next.id ? next : item)),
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
        ) : (
          <p className="mb-3 text-sm text-muted">
            {group === "socials"
              ? "Add social profiles to display them separately from your links."
              : "Add links, images, headings, or text to your page."}
          </p>
        )}
        {group === "socials" ? (
          <Button
            variant="secondary"
            className="mt-3"
            disabled={busy !== null}
            onClick={() => addBlock("socials")}
          >
            <Plus size={16} aria-hidden="true" />
            Add social links
          </Button>
        ) : (
          <Button
            variant="secondary"
            className="mt-3 w-full border-dashed"
            disabled={busy !== null}
            onClick={() => addBlock("link")}
          >
            <Plus size={16} aria-hidden="true" />
            Add another link
          </Button>
        )}
      </section>
    );
  };
  return (
    <Dialog.Root>
      <main className="mx-auto w-full max-w-7xl px-4 pb-8 sm:px-6 lg:px-8">
        <header className="sticky top-0 z-30 -mx-4 flex flex-wrap items-center justify-between gap-3 border-b border-line bg-canvas px-4 py-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            {document.profile.avatar ? (
              <img
                src={document.profile.avatar}
                alt=""
                className="size-11 shrink-0 rounded-xl border border-line object-cover"
              />
            ) : (
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent/15 text-lg font-semibold text-accent">
                {document.profile.displayName.slice(0, 1) || "L"}
              </span>
            )}
            <div className="min-w-0">
              <p className="text-xs leading-5 text-muted">
                {isPublished ? "Published" : "Draft"}
                {isPublished && hasUnpublishedChanges && " · Changes to publish"}
                {hasUnsavedChanges && " · Unsaved changes"}
              </p>
              <h1 className="mt-0.5 max-w-[220px] truncate text-lg font-semibold tracking-[-.035em]">
                {document.profile.displayName || "Your page"}
              </h1>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isPublished && (
              <a
                href={
                  customDomain
                    ? `https://${customDomain}`
                    : `/${initial.publishedUsername || username}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="hidden min-h-11 items-center gap-2 rounded-lg px-3 text-xs text-muted hover:text-ink sm:inline-flex"
              >
                View live <ExternalLink size={14} aria-hidden="true" />
              </a>
            )}
            <Dialog.Trigger className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-medium text-ink hover:bg-surface-raised sm:text-sm xl:hidden">
              <Eye size={16} aria-hidden="true" /> Preview
            </Dialog.Trigger>
            <button
              disabled={busy !== null || !hasUnsavedChanges}
              onClick={() => void save(false)}
              className="min-h-11 shrink-0 rounded-lg border border-line bg-surface px-3 text-xs font-medium disabled:opacity-50 sm:px-5 sm:text-sm"
            >
              {busy === "save" ? "Saving…" : hasUnsavedChanges ? "Save draft" : "Saved"}
            </button>
            <button
              disabled={busy !== null}
              onClick={() => void save(true)}
              className="min-h-11 shrink-0 rounded-lg bg-accent px-3 text-xs font-semibold text-accent-contrast hover:bg-accent-hover disabled:opacity-50 sm:px-5 sm:text-sm"
            >
              {busy === "publish" ? "Publishing…" : "Publish"}
            </button>
          </div>
        </header>
        {notice && (
          <div
            role={noticeIsError ? "alert" : "status"}
            className={`mt-4 flex items-start justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm shadow-lg ${noticeIsError ? "text-danger" : busy ? "text-ink" : "text-success"}`}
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
        <div className="mt-6 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_390px] xl:gap-6">
          <Tabs
            value={section}
            onValueChange={(value) => selectSection(String(value))}
            aria-label="Page settings"
            className="min-w-0 space-y-4"
          >
            <TabsList
              aria-label="Editor sections"
              className="grid grid-cols-3 gap-1 rounded-xl border border-line bg-surface p-1"
            >
              {(
                [
                  ["details", "Profile", UserRound],
                  ["blocks", "Content", Layers],
                  ["appearance", "Design", Palette],
                ] as const
              ).map(([id, label, Icon]) => (
                <TabsTrigger key={id} value={id}>
                  <Icon size={16} aria-hidden="true" />
                  {label}
                </TabsTrigger>
              ))}
            </TabsList>
            <TabsContent
              render={<article />}
              value="details"
              keepMounted
              id="details"
              className="scroll-mt-56 rounded-xl border border-line sm:scroll-mt-48 bg-surface p-5 sm:p-6"
            >
              <h2 className="text-lg font-semibold tracking-tight">Profile</h2>
              <p className="mt-1 text-xs leading-5 text-muted">
                Introduce yourself with a name, photo, and bio.
              </p>
              <div className="mt-4 grid gap-4">
                <label className="grid content-start gap-2 text-xs font-medium text-muted">
                  Display name
                  <input
                    data-profile-field="displayName"
                    className="editor-input"
                    value={document.profile.displayName}
                    onChange={(e) => patchProfile("displayName", e.target.value)}
                  />
                </label>
                <label className="grid gap-2 text-sm font-medium">
                  Bio
                  <textarea
                    data-profile-field="bio"
                    className="editor-input min-h-36 resize-y font-normal leading-6"
                    rows={5}
                    maxLength={500}
                    placeholder="Tell visitors a little about yourself and what you share."
                    aria-describedby="profile-bio-help"
                    value={document.profile.bio}
                    onChange={(e) => patchProfile("bio", e.target.value)}
                  />
                  <span
                    id="profile-bio-help"
                    className="flex flex-wrap justify-between gap-2 text-xs font-normal text-muted"
                  >
                    <span>Appears below your name. Preview updates as you type.</span>
                    <span className="tabular-nums">{document.profile.bio.length}/500</span>
                  </span>
                </label>
                <ProfileImagePicker
                  profile={document.profile}
                  theme={document.theme}
                  disabled={busy !== null}
                  onUpload={uploadAvatar}
                  onRemove={() => setRemoveAvatarOpen(true)}
                  onPositionChange={(avatarPosition) =>
                    setDocument((current) => ({
                      ...current,
                      profile: { ...current.profile, avatarPosition },
                    }))
                  }
                  onZoomChange={(avatarZoom) =>
                    setDocument((current) => ({
                      ...current,
                      profile: { ...current.profile, avatarZoom },
                    }))
                  }
                />
                <FaviconPicker
                  favicon={document.profile.favicon ?? null}
                  avatar={document.profile.avatar}
                  disabled={busy !== null}
                  onUpload={(file) => uploadAsset(file, undefined, "favicon")}
                  onRemove={() =>
                    setDocument((current) => ({
                      ...current,
                      profile: { ...current.profile, favicon: null },
                    }))
                  }
                />
              </div>
            </TabsContent>
            <TabsContent
              render={<section />}
              value="blocks"
              keepMounted
              id="blocks"
              className="min-w-0 scroll-mt-56 space-y-4 sm:scroll-mt-48"
            >
              <div className="space-y-4">
                <div>
                  <h2 className="text-lg font-semibold tracking-tight">
                    Links & content{" "}
                    <span className="ml-1 text-sm font-normal text-muted">
                      {document.blocks.length}
                    </span>
                  </h2>
                  <p className="mt-1 text-sm leading-6 text-muted">
                    Build your page in the order visitors will see it.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button disabled={busy !== null} onClick={() => addBlock("link")}>
                    <Plus size={16} aria-hidden="true" />
                    Add link
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={busy !== null}
                    aria-expanded={showLibrary}
                    aria-controls="content-library"
                    onClick={() => setShowLibrary((open) => !open)}
                  >
                    Add content
                  </Button>
                  <LinktreeImportDialog
                    existing={document.blocks}
                    disabled={busy !== null}
                    onImport={applyLinktreeImport}
                  />
                </div>
              </div>
              <div
                id="content-library"
                hidden={!showLibrary}
                className="mb-6 rounded-xl border border-line bg-canvas p-3"
              >
                <p className="mb-3 text-xs leading-5 text-muted">Choose what to add to your page</p>
                <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">
                  {(
                    Object.entries(blockRegistry) as Array<
                      [ProfileBlock["type"], { label: string; description: string }]
                    >
                  ).map(([type, meta]) => {
                    const Icon = blockIcons[type];
                    return (
                      <button
                        key={type}
                        type="button"
                        disabled={busy !== null}
                        onClick={() => addBlock(type)}
                        title={meta.description}
                        className="group flex min-h-20 items-start gap-3 rounded-xl border border-line bg-canvas/50 p-3.5 text-left transition-colors hover:border-accent/50 hover:bg-surface-raised disabled:opacity-50"
                      >
                        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-raised text-muted">
                          <Icon size={18} aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium">{meta.label}</span>
                          <span className="mt-1 block text-xs leading-5 text-muted">
                            {meta.description}
                          </span>
                        </span>
                        <Plus size={13} className="shrink-0 text-muted" aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>
              </div>
              {renderBlockGroup("socials")}
              {renderBlockGroup("content")}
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
                  Add your first link, image, or social profile using “Add content”.
                </p>
              )}
            </TabsContent>
            <TabsContent
              render={<article />}
              value="appearance"
              keepMounted
              id="appearance"
              className="scroll-mt-56 rounded-xl border border-line sm:scroll-mt-48 bg-surface p-5 sm:p-6"
            >
              <h2 className="text-lg font-semibold tracking-tight">Appearance</h2>
              <p className="mt-1 text-xs leading-5 text-muted">
                Choose a starting look for your page.
              </p>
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
                <div className="mt-6 border-t border-line pt-5">
                  <h3 className="text-sm font-medium">Customize your look</h3>
                  <p className="mt-1 text-xs leading-5 text-muted">
                    {initial.advancedCustomization
                      ? "Fine-tune colors, typography, and link shapes."
                      : "Save your page to unlock custom colors, typography, and link shapes."}
                  </p>
                </div>
                <div className="mt-4 grid grid-cols-1 gap-3 min-[480px]:grid-cols-3">
                  {(
                    [
                      ["background", "Background"],
                      ["foreground", "Text"],
                      ["accent", "Accent"],
                    ] as const
                  ).map(([key, label]) => (
                    <ColorField
                      key={key}
                      label={label}
                      value={document.theme[key]}
                      disabled={!initial.advancedCustomization}
                      onChange={(color) =>
                        setDocument((current) => ({
                          ...current,
                          theme: { ...current.theme, [key]: color },
                        }))
                      }
                    />
                  ))}
                </div>
                <div className="mt-6 space-y-3">
                  <div>
                    <h3 className="text-sm font-medium">Link shape</h3>
                    <p className="mt-1 text-xs text-muted">
                      Choose how the links on your page are framed.
                    </p>
                  </div>
                  <VisualChoices
                    label="Link shape"
                    options={pageShapeChoices}
                    value={document.theme.buttonStyle}
                    disabled={!initial.advancedCustomization}
                    onValueChange={(value) =>
                      setDocument((current) => ({
                        ...current,
                        theme: {
                          ...current.theme,
                          buttonStyle: value as ProfileDocument["theme"]["buttonStyle"],
                        },
                      }))
                    }
                  />
                </div>
                <div className="mt-6 space-y-3">
                  <div>
                    <h3 className="text-sm font-medium">Typography</h3>
                    <p className="mt-1 text-xs text-muted">
                      Preview each type style before choosing.
                    </p>
                  </div>
                  <VisualChoices
                    label="Typography"
                    options={fontChoices}
                    value={document.theme.font}
                    disabled={!initial.advancedCustomization}
                    onValueChange={(value) =>
                      setDocument((current) => ({
                        ...current,
                        theme: {
                          ...current.theme,
                          font: value as ProfileDocument["theme"]["font"],
                        },
                      }))
                    }
                  />
                </div>
              </fieldset>
            </TabsContent>
          </Tabs>
          <aside aria-label="Live page preview" className="hidden xl:sticky xl:top-28 xl:block">
            <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_16px_48px_-24px_rgba(0,0,0,0.8)]">
              <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
                <div>
                  <h2 className="text-sm font-medium">Draft preview</h2>
                  <p className="mt-0.5 text-xs text-muted">Your page, as you build it</p>
                </div>
                <Dialog.Trigger className="min-h-10 rounded-lg border border-line px-3 text-xs hover:bg-surface-raised">
                  Expand
                </Dialog.Trigger>
              </div>
              <div className="bg-surface-raised p-4 sm:p-5">
                <div className="max-h-[calc(100dvh-16rem)] min-h-72 overflow-y-auto overscroll-contain rounded-xl border border-white/10 shadow-xl [scrollbar-gutter:stable]">
                  <PublicProfile
                    preview
                    profile={{ username, document, publishedAt: null, analyticsEnabled: false }}
                    marketingHref="#"
                  />
                </div>
              </div>
              <p className="flex items-center gap-2 border-t border-line px-4 py-3 text-xs leading-5 text-muted">
                <span
                  className={`size-1.5 shrink-0 rounded-full ${hasUnsavedChanges ? "bg-amber-400" : "bg-success"}`}
                />
                {hasUnsavedChanges ? "Unsaved changes" : "Draft saved"} · Links inactive
              </p>
            </div>
          </aside>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-line pt-5">
          <button
            onClick={exportJson}
            className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-muted hover:bg-surface-raised hover:text-ink"
          >
            <Download size={15} /> Export
          </button>
          <label className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-xs text-muted hover:bg-surface-raised hover:text-ink focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink">
            <Upload size={15} /> Import backup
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
        <ProfileJsonHelp />

        <ConfirmDialog
          open={removeAvatarOpen}
          onOpenChange={setRemoveAvatarOpen}
          title="Remove profile image?"
          description="This removes the hero image and blurred background from your draft. Your live page changes when you publish."
          actionLabel="Remove image"
          disabled={busy !== null}
          onConfirm={() =>
            setDocument((current) => ({
              ...current,
              profile: { ...current.profile, avatar: null },
            }))
          }
        />
        <ConfirmDialog
          open={pendingImport !== null}
          onOpenChange={(open) => {
            if (!open) setPendingImport(null);
          }}
          title="Replace your page with this import?"
          description="This replaces the content and design in the editor, including unsaved changes. Your saved draft and published page only change when you save or publish."
          actionLabel="Replace page"
          disabled={busy !== null}
          onConfirm={() => {
            if (!pendingImport) return;
            setDocument(pendingImport);
            setRemovedBlocks([]);
            setPreviousTheme(null);
            setFieldError(null);
            setNotice("Profile JSON imported. Save your draft to keep the changes.");
          }}
        />
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-40 bg-black/70" />
          <Dialog.Popup className="fixed inset-0 z-50 flex h-[100dvh] flex-col bg-surface text-ink outline-none">
            <div className="flex shrink-0 items-center justify-between border-b border-line px-5 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
              <div>
                <Dialog.Title className="text-sm font-medium">Draft preview</Dialog.Title>
                <Dialog.Description className="mt-0.5 text-xs text-muted">
                  Your current edits, before publishing. Links are inactive in this preview.
                </Dialog.Description>
              </div>
              <Dialog.Close
                aria-label="Close preview"
                className="grid size-11 shrink-0 place-items-center rounded-lg border border-line text-ink active:bg-surface-raised"
              >
                <X size={18} aria-hidden="true" />
              </Dialog.Close>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-surface-raised px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
              <div className="mx-auto max-w-[390px] overflow-clip rounded-xl border border-line">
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
