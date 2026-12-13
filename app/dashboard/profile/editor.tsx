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
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from "@/components/ui/dialog";
import {
  profileDocumentV1Schema,
  profileExceedsWriteLimit,
  PROFILE_SIZE_ERROR,
  type ProfileBlock,
  type ProfileDocument,
} from "@/lib/profile/schema";
import { blockRegistry } from "@/lib/profile/registry";
import { creatorAddress } from "@/lib/profile/address";
import { sameTheme, resolveGlassSettings, hasLightBackground } from "@/lib/profile/theme";
import { GlassSettingsControls } from "@/components/glass-settings";
import { GoogleFontPicker } from "@/components/google-font-picker";
import { Slider } from "@/components/ui/slider";
import Download from "lucide-react/icons/download";
import Eye from "lucide-react/icons/eye";
import Plus from "lucide-react/icons/plus";
import Upload from "lucide-react/icons/upload";
import X from "lucide-react/icons/x";
import Link2 from "lucide-react/icons/link-2";
import Type from "lucide-react/icons/type";
import AlignLeft from "lucide-react/icons/text-align-start";
import ImageIcon from "lucide-react/icons/image";
import Share2 from "lucide-react/icons/share-2";
import { UserIcon } from "@/components/animated-icons/user";
import { PaletteIcon } from "@/components/animated-icons/palette";
import { Link2Icon } from "@/components/animated-icons/link-2";
import ExternalLink from "lucide-react/icons/external-link";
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
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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

function withBlockGroup(block: ProfileBlock, groupId?: string): ProfileBlock {
  if (block.type === "link") return { ...block, data: { ...block.data, groupId } };
  if (block.type === "heading") return { ...block, data: { ...block.data, groupId } };
  return block;
}

export default function ProfileEditor({
  initial,
  baseDomain,
  customDomain,
}: {
  baseDomain: string;
  customDomain: string | null;
  initial: {
    profileId: string | null;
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
    if (window.location.hash !== `#${next}`) {
      // Keep the tab strip in place while preserving Back/Forward and sidebar state.
      const oldURL = window.location.href;
      window.history.pushState(window.history.state, "", `#${next}`);
      window.dispatchEvent(
        new HashChangeEvent("hashchange", { oldURL, newURL: window.location.href }),
      );
    }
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
  const [selectedGroup, setSelectedGroup] = useState("");
  const activeGroup =
    selectedGroup && document.linkGroups?.some((group) => group.id === selectedGroup)
      ? selectedGroup
      : "";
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
  const groupTabsRef = useRef<HTMLDivElement>(null);
  const pendingBlockFocus = useRef<{ id: string; field: string } | null>(null);
  const pendingUndoFocus = useRef(false);
  const undoButton = useRef<HTMLButtonElement>(null);
  const hasUnsavedChanges = JSON.stringify({ username, document }) !== savedSnapshot;
  useEffect(() => {
    const list = groupTabsRef.current;
    const tab = list?.querySelector<HTMLElement>("[data-active]");
    if (!list || !tab || list.scrollWidth <= list.clientWidth) return;
    const bounds = list.getBoundingClientRect();
    const selected = tab.getBoundingClientRect();
    if (selected.left < bounds.left) list.scrollLeft += selected.left - bounds.left;
    else if (selected.right > bounds.right) list.scrollLeft += selected.right - bounds.right;
  }, [activeGroup, section, document.linkGroups?.length]);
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
  const addBlock = (type: ProfileBlock["type"], groupId?: string) => {
    selectSection("blocks");
    setShowLibrary(false);
    const created = newBlock(type);
    const block = groupId ? withBlockGroup(created, groupId) : created;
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
    setSelectedGroup("");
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
        if (block.type === "link" || block.type === "heading")
          setSelectedGroup(block.data.groupId ?? "");
        setFieldError({ blockId: block.id, field, message });
        requestAnimationFrame(() =>
          window.document
            .querySelector<HTMLElement>(
              `[data-block-id="${window.CSS.escape(block.id)}"] [data-editor-field="${window.CSS.escape(field)}"]`,
            )
            ?.focus(),
        );
      } else {
        setFieldError(null);
        if (issue?.path[0] === "linkGroups" && typeof issue.path[1] === "number") {
          selectSection("blocks");
          const groupIndex = issue.path[1];
          setSelectedGroup(document.linkGroups?.[groupIndex]?.id ?? "");
          requestAnimationFrame(() =>
            window.document
              .querySelector<HTMLElement>(`[data-link-group-index="${groupIndex}"]`)
              ?.focus(),
          );
        }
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
        issue?.path[0] === "linkGroups"
          ? "Give each link group a name."
          : issue?.path[0] === "blocks" && issue.path.length === 1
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
        const saved = await saveProfile({
          profileId: initial.profileId,
          username,
          document,
          revision,
        });
        if (!saved.ok) throw new Error(saved.error);
        savedRevision = saved.revision;
        setRevision(saved.revision);
        setSavedSnapshot(JSON.stringify({ username, document }));
        setHasUnpublishedChanges(true);
      }
      if (publish) {
        const published = await publishProfile(initial.profileId!, savedRevision);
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
      group === "socials"
        ? block.type === "socials"
        : block.type !== "socials" &&
          ((block.type !== "link" && block.type !== "heading") ||
            (block.data.groupId ?? "") === activeGroup);
    const blocks = document.blocks.filter(belongsToGroup);
    const title = group === "socials" ? "Social links" : "Group content";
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
                    linkGroups={document.linkGroups ?? []}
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
          <p className="mb-3 text-sm text-muted-foreground">
            {group === "socials"
              ? "Add social profiles to display them separately from your links."
              : "No content in this group yet."}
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
            onClick={() => addBlock("link", activeGroup || undefined)}
          >
            <Plus size={16} aria-hidden="true" />
            Add link to this group
          </Button>
        )}
      </section>
    );
  };
  return (
    <Dialog>
      <main className="mx-auto w-full max-w-7xl px-4 pb-8 sm:px-6 lg:px-8">
        <header className="profile-editor-header sticky top-14 z-30 -mx-4 flex flex-wrap items-center justify-between gap-3 border-b border-line bg-canvas px-4 py-4 sm:-mx-6 sm:px-6 md:top-0 lg:-mx-8 lg:px-8">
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
              <p className="text-xs leading-5 text-muted-foreground">
                {isPublished ? "Published" : "Draft"}
                {isPublished && hasUnpublishedChanges && " · Changes to publish"}
                {hasUnsavedChanges && " · Unsaved changes"}
              </p>
              <h1 className="mt-0.5 max-w-[220px] truncate text-lg font-semibold tracking-[-.035em]">
                {document.profile.displayName || "Your page"}
              </h1>
            </div>
          </div>
          <div className="editor-actions flex flex-wrap items-center gap-2">
            {isPublished && (
              <a
                href={
                  customDomain
                    ? `https://${customDomain}`
                    : `/${initial.publishedUsername || username}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="hidden min-h-11 items-center gap-2 rounded-lg px-3 text-xs text-muted-foreground hover:text-ink sm:inline-flex"
              >
                View live <ExternalLink size={14} aria-hidden="true" />
              </a>
            )}
            <DialogTrigger
              render={<Button variant="ghost" />}
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-medium text-ink hover:bg-surface-raised sm:text-sm xl:hidden"
            >
              <Eye size={16} aria-hidden="true" /> Preview
            </DialogTrigger>
            <Button
              variant="secondary"
              disabled={busy !== null || !hasUnsavedChanges}
              onClick={() => void save(false)}
              className="min-h-11 shrink-0 rounded-lg border border-line bg-surface px-3 text-xs font-medium disabled:opacity-50 sm:px-5 sm:text-sm"
            >
              {busy === "save" ? "Saving…" : hasUnsavedChanges ? "Save draft" : "Saved"}
            </Button>
            <Button
              disabled={busy !== null}
              onClick={() => void save(true)}
              className="min-h-11 shrink-0 rounded-lg bg-accent px-3 text-xs font-semibold text-accent-contrast hover:bg-accent-hover disabled:opacity-50 sm:px-5 sm:text-sm"
            >
              {busy === "publish" ? "Publishing…" : "Publish"}
            </Button>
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
            <Button
              variant="ghost"
              type="button"
              onClick={() => setNotice("")}
              aria-label="Dismiss message"
              className="-my-2 -mr-2 grid size-11 shrink-0 place-items-center rounded-lg text-ink hover:bg-surface-raised"
            >
              <X size={16} aria-hidden="true" />
            </Button>
          </div>
        )}
        <div className="mt-6 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_390px] xl:gap-6">
          <Tabs
            value={section}
            onValueChange={(value) => selectSection(String(value))}
            aria-label="Page settings"
            className="min-w-0 space-y-4"
          >
            <TabsList aria-label="Editor sections" className="!grid grid-cols-3">
              {(
                [
                  ["details", "Profile", UserIcon],
                  ["blocks", "Content", Link2Icon],
                  ["appearance", "Design", PaletteIcon],
                ] as const
              ).map(([id, label, Icon]) => (
                <TabsTrigger
                  key={id}
                  value={id}
                  className="min-w-0 !gap-1.5 !px-1 sm:!gap-2 sm:!px-3"
                >
                  <Icon size={16} aria-hidden="true" className="hidden min-[370px]:inline-flex" />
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
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Introduce yourself with a name, photo, and bio.
              </p>
              <div className="mt-4 grid gap-4">
                <label className="grid content-start gap-2 text-xs font-medium text-muted-foreground">
                  Display name
                  <Input
                    data-profile-field="displayName"
                    value={document.profile.displayName}
                    onChange={(e) => patchProfile("displayName", e.target.value)}
                  />
                </label>
                <label className="grid gap-2 text-sm font-medium">
                  Bio
                  <Textarea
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
                    className="flex flex-wrap justify-between gap-2 text-xs font-normal text-muted-foreground"
                  >
                    <span>Appears below your name. Preview updates as you type.</span>
                    <span className="tabular-nums">{document.profile.bio.length}/500</span>
                  </span>
                </label>
                <ProfileImagePicker
                  document={document}
                  username={username}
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
                    <span className="ml-1 text-sm font-normal text-muted-foreground">
                      {document.blocks.length}
                    </span>
                  </h2>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">
                    Build your page in the order visitors will see it.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    disabled={busy !== null}
                    onClick={() => addBlock("link", activeGroup || undefined)}
                  >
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
              <section
                className="rounded-2xl border border-line bg-surface/40 p-4 sm:p-5"
                aria-label="Link groups"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold">Groups</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Choose a tab to edit its links and headings.
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    disabled={(document.linkGroups?.length ?? 0) >= 12 || busy !== null}
                    onClick={() => {
                      const id = `group_${crypto.randomUUID().replaceAll("-", "")}`;
                      setDocument((current) => ({
                        ...current,
                        linkGroups: [
                          ...(current.linkGroups ?? []),
                          { id, name: `Group ${(current.linkGroups?.length ?? 0) + 2}` },
                        ],
                      }));
                      setSelectedGroup(id);
                    }}
                  >
                    <Plus size={16} aria-hidden="true" /> Add group
                  </Button>
                </div>
                <Tabs
                  value={`group:${activeGroup}`}
                  onValueChange={(value) => setSelectedGroup(String(value).slice(6))}
                >
                  <TabsList
                    ref={groupTabsRef}
                    aria-label="Groups to edit"
                    className="mt-4 w-full overflow-x-auto overscroll-x-contain"
                  >
                    <TabsTrigger value="group:" className="min-w-fit">
                      Main
                    </TabsTrigger>
                    {(document.linkGroups ?? []).map((group) => (
                      <TabsTrigger key={group.id} value={`group:${group.id}`} className="min-w-fit">
                        {group.name || "Untitled group"}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                  {[{ id: "", name: "Main" }, ...(document.linkGroups ?? [])].map(
                    (group, index) => (
                      <TabsContent key={group.id} value={`group:${group.id}`} className="pt-4">
                        {group.id && (
                          <div className="mb-4 flex gap-2">
                            <label className="min-w-0 flex-1 text-xs text-muted-foreground">
                              Group name
                              <Input
                                className="editor-input mt-1 w-full"
                                data-link-group-index={index - 1}
                                disabled={busy !== null}
                                maxLength={40}
                                value={group.name}
                                onChange={(event) =>
                                  setDocument((current) => ({
                                    ...current,
                                    linkGroups: current.linkGroups?.map((item) =>
                                      item.id === group.id
                                        ? { ...item, name: event.target.value }
                                        : item,
                                    ),
                                  }))
                                }
                              />
                            </label>
                            <Button
                              className="self-end"
                              variant="destructive-ghost"
                              disabled={busy !== null}
                              onClick={() => {
                                setSelectedGroup("");
                                setDocument((current) => ({
                                  ...current,
                                  linkGroups: current.linkGroups?.filter(
                                    (item) => item.id !== group.id,
                                  ),
                                  blocks: current.blocks.map((block) =>
                                    (block.type === "link" || block.type === "heading") &&
                                    block.data.groupId === group.id
                                      ? withBlockGroup(block)
                                      : block,
                                  ),
                                }));
                              }}
                            >
                              Remove group
                            </Button>
                          </div>
                        )}
                        <p className="mb-3 text-xs leading-5 text-muted-foreground">
                          Text and images are shared across all groups. Removing a group moves its
                          links and headings to Main.
                        </p>
                        {activeGroup === group.id && renderBlockGroup("content")}
                      </TabsContent>
                    ),
                  )}
                </Tabs>
              </section>
              <div
                id="content-library"
                hidden={!showLibrary}
                className="mb-6 rounded-xl border border-line bg-canvas p-3"
              >
                <p className="mb-3 text-xs leading-5 text-muted-foreground">
                  Choose what to add to your page
                </p>
                <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">
                  {(
                    Object.entries(blockRegistry) as Array<
                      [ProfileBlock["type"], { label: string; description: string }]
                    >
                  ).map(([type, meta]) => {
                    const Icon = blockIcons[type];
                    return (
                      <Button
                        variant="ghost"
                        key={type}
                        type="button"
                        disabled={busy !== null}
                        onClick={() => addBlock(type, activeGroup || undefined)}
                        title={meta.description}
                        className="group min-h-20 w-full !justify-start items-start gap-3 rounded-xl border border-line bg-canvas/50 p-3.5 text-left hover:border-accent/50"
                      >
                        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-raised text-muted-foreground">
                          <Icon size={18} aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium">{meta.label}</span>
                          <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                            {meta.description}
                          </span>
                        </span>
                        <Plus
                          size={13}
                          className="shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                      </Button>
                    );
                  })}
                </div>
              </div>
              {renderBlockGroup("socials")}
              <p role="status" className="sr-only">
                {reorderMessage}
              </p>
              {removedBlocks.length > 0 && (
                <div
                  role="status"
                  className="sticky bottom-24 z-20 mt-4 flex items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm text-muted-foreground shadow-lg"
                >
                  <span>
                    {removedBlocks.length === 1
                      ? `${blockRegistry[removedBlocks[0].block.type].label} removed.`
                      : `${removedBlocks.length} blocks removed.`}
                  </span>
                  <Button
                    variant="ghost"
                    type="button"
                    ref={undoButton}
                    className="text-ink"
                    onClick={(event) => {
                      const removedBlock = removedBlocks.at(-1);
                      if (!removedBlock) return;
                      if (
                        removedBlock.block.type === "link" ||
                        removedBlock.block.type === "heading"
                      ) {
                        const groupId = removedBlock.block.data.groupId;
                        setSelectedGroup(
                          groupId && document.linkGroups?.some((group) => group.id === groupId)
                            ? groupId
                            : "",
                        );
                      }
                      if (event.detail === 0 && removedBlocks.length === 1)
                        pendingBlockFocus.current = { id: removedBlock.block.id, field: "toggle" };
                      setDocument((current) => {
                        if (current.blocks.some((item) => item.id === removedBlock.block.id))
                          return current;
                        const blocks = [...current.blocks];
                        const restoredGroupId =
                          removedBlock.block.type === "link" ||
                          removedBlock.block.type === "heading"
                            ? removedBlock.block.data.groupId
                            : undefined;
                        const restored =
                          (removedBlock.block.type === "link" ||
                            removedBlock.block.type === "heading") &&
                          restoredGroupId &&
                          !current.linkGroups?.some((group) => group.id === restoredGroupId)
                            ? withBlockGroup(removedBlock.block)
                            : removedBlock.block;
                        blocks.splice(Math.max(0, removedBlock.index), 0, restored);
                        return { ...current, blocks };
                      });
                      setRemovedBlocks((current) => current.slice(0, -1));
                    }}
                  >
                    Undo{removedBlocks.length > 1 ? " last" : ""}
                  </Button>
                </div>
              )}
              {document.blocks.length === 0 && (
                <p className="rounded-2xl border border-dashed border-line p-7 text-center text-sm text-muted-foreground">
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
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Choose a starting look for your page.
              </p>
              <fieldset disabled={busy !== null} className="min-w-0 border-0 p-0">
                <div className="mt-4">
                  <ThemePicker
                    theme={document.theme}
                    onChange={(theme) => {
                      if (sameTheme(theme, document.theme)) return;
                      setPreviousTheme(document.theme);
                      setDocument((current) => ({
                        ...current,
                        theme: {
                          ...theme,
                          glass: current.theme.glass,
                          ambient: current.theme.ambient,
                        },
                      }));
                    }}
                  />
                </div>
                {previousTheme && (
                  <div
                    className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-surface-raised px-4 py-3 text-sm text-muted-foreground"
                    role="status"
                  >
                    <span>Look changed.</span>
                    <Button
                      variant="ghost"
                      type="button"
                      className="text-ink"
                      onClick={() => {
                        setDocument((current) => ({ ...current, theme: previousTheme }));
                        setPreviousTheme(null);
                      }}
                    >
                      Restore previous look
                    </Button>
                  </div>
                )}
                <div className="mt-6 border-t border-line pt-5">
                  <h3 className="text-sm font-medium">Customize your look</h3>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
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
                <div className="mt-6 space-y-3 border-t border-line pt-5">
                  <div>
                    <h3 className="text-sm font-medium">Background glow</h3>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">
                      Adjust the glow made from your profile image.
                      {!document.profile.avatar && " Add an image to see these settings."}
                    </p>
                  </div>
                  {(
                    [
                      {
                        key: "opacity",
                        label: "Image strength",
                        max: 100,
                        factor: 100,
                        suffix: "%",
                        fallback: hasLightBackground(document.theme.background) ? 0.25 : 0.08,
                      },
                      {
                        key: "blur",
                        label: "Image blur",
                        max: 200,
                        factor: 1,
                        suffix: " px",
                        fallback: 160,
                      },
                      {
                        key: "tint",
                        label: "Background tint",
                        max: 100,
                        factor: 100,
                        suffix: "%",
                        fallback: hasLightBackground(document.theme.background) ? 0.76 : 0.36,
                      },
                    ] as const
                  ).map(({ key, label, max, factor, suffix, fallback }) => (
                    <div key={key}>
                      <div className="flex justify-between gap-2 text-xs text-muted-foreground">
                        <span>{label}</span>
                        <span aria-hidden="true">
                          {Math.round((document.theme.ambient?.[key] ?? fallback) * factor)}
                          {suffix}
                        </span>
                      </div>
                      <Slider
                        label={label}
                        max={max}
                        value={Math.round((document.theme.ambient?.[key] ?? fallback) * factor)}
                        disabled={!initial.advancedCustomization}
                        onValueChange={(next) =>
                          setDocument((current) => ({
                            ...current,
                            theme: {
                              ...current.theme,
                              ambient: { ...current.theme.ambient, [key]: next / factor },
                            },
                          }))
                        }
                      />
                    </div>
                  ))}
                  <ColorField
                    label="Background tint color"
                    value={document.theme.ambient?.color ?? document.theme.background}
                    disabled={!initial.advancedCustomization}
                    onChange={(color) =>
                      setDocument((current) => ({
                        ...current,
                        theme: { ...current.theme, ambient: { ...current.theme.ambient, color } },
                      }))
                    }
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    className="text-xs text-muted-foreground"
                    disabled={!initial.advancedCustomization || !document.theme.ambient}
                    onClick={() =>
                      setDocument((current) => {
                        const theme = { ...current.theme };
                        delete theme.ambient;
                        return { ...current, theme };
                      })
                    }
                  >
                    Reset background glow
                  </Button>
                </div>
                <div className="mt-6 space-y-3">
                  <div>
                    <h3 className="text-sm font-medium">Link shape</h3>
                    <p className="mt-1 text-xs text-muted-foreground">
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
                  {document.blocks.some((block) => block.type === "link" && block.style.radius) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span>Some links use their own shape.</span>
                      <Button
                        type="button"
                        variant="ghost"
                        disabled={!initial.advancedCustomization}
                        onClick={() =>
                          setDocument((current) => ({
                            ...current,
                            blocks: current.blocks.map((block) => {
                              if (block.type !== "link" || !block.style.radius) return block;
                              const style = { ...block.style };
                              delete style.radius;
                              return { ...block, style };
                            }),
                          }))
                        }
                      >
                        Apply page shape to all links
                      </Button>
                    </div>
                  )}
                </div>
                <div className="mt-6 space-y-3">
                  <div>
                    <h3 className="text-sm font-medium">Liquid glass</h3>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">
                      Set the default glass for links and social icons. Individual blocks can
                      override these settings.
                    </p>
                  </div>
                  <GlassSettingsControls
                    value={resolveGlassSettings(document.theme)}
                    disabled={!initial.advancedCustomization}
                    onChange={(glass) =>
                      setDocument((current) => ({ ...current, theme: { ...current.theme, glass } }))
                    }
                  />
                  <Button
                    variant="ghost"
                    type="button"
                    disabled={!initial.advancedCustomization || !document.theme.glass}
                    className="text-xs text-muted-foreground"
                    onClick={() =>
                      setDocument((current) => {
                        const theme = { ...current.theme };
                        delete theme.glass;
                        return { ...current, theme };
                      })
                    }
                  >
                    Reset glass settings
                  </Button>
                </div>
                <div className="mt-6 space-y-3">
                  <div>
                    <h3 className="text-sm font-medium">Typography</h3>
                    <p className="mt-1 text-xs text-muted-foreground">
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
                  <GoogleFontPicker
                    value={document.theme.font}
                    disabled={!initial.advancedCustomization}
                    onChange={(font) =>
                      setDocument((current) => ({ ...current, theme: { ...current.theme, font } }))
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
                  <p className="mt-0.5 text-xs text-muted-foreground">Your page, as you build it</p>
                </div>
                <DialogTrigger
                  render={<Button variant="secondary" />}
                  className="min-h-11 rounded-lg border border-line px-3 text-xs hover:bg-surface-raised"
                >
                  Expand
                </DialogTrigger>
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
              <p className="flex items-center gap-2 border-t border-line px-4 py-3 text-xs leading-5 text-muted-foreground">
                <span
                  className={`size-1.5 shrink-0 rounded-full ${hasUnsavedChanges ? "bg-amber-400" : "bg-success"}`}
                />
                {hasUnsavedChanges ? "Unsaved changes" : "Draft saved"} · Links inactive
              </p>
            </div>
          </aside>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-line pt-5">
          <Button
            variant="ghost"
            onClick={exportJson}
            className="flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-xs text-muted-foreground hover:bg-surface-raised hover:text-ink"
          >
            <Download size={15} /> Export
          </Button>
          <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-xs text-muted-foreground hover:bg-surface-raised hover:text-ink focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink">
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
        <DialogContent variant="fullscreen">
          <div className="flex shrink-0 items-center justify-between border-b border-line px-5 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
            <div>
              <DialogTitle className="text-sm font-medium">Draft preview</DialogTitle>
              <DialogDescription className="mt-0.5 text-xs text-muted-foreground">
                Your current edits, before publishing. Links are inactive in this preview.
              </DialogDescription>
            </div>
            <DialogClose
              render={<Button variant="secondary" className="!p-0" />}
              aria-label="Close preview"
              className="grid size-11 shrink-0 place-items-center rounded-lg border border-line text-ink active:bg-surface-raised"
            >
              <X size={18} aria-hidden="true" />
            </DialogClose>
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
        </DialogContent>
      </main>
    </Dialog>
  );
}
