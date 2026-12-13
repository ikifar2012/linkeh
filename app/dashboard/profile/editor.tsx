"use client";

import {
  lazy,
  Suspense,
  useDeferredValue,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from "react";
import { useEditorHistory } from "./use-editor-history";
import { useDashboardSection } from "@/lib/client/use-dashboard-section";
import { useUnsavedChangesWarning } from "../use-unsaved-changes-warning";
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
import { LinkStyleControls } from "./link-style-controls";
import { PublicProfile } from "@/components/public-profile";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { LinktreeImportDialog, type ImportedSelection } from "@/components/linktree-import-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ProfileImagePicker } from "@/components/profile-image-picker";
import { ProfileJsonHelp } from "@/components/profile-json-help";
import { FaviconPicker } from "@/components/favicon-picker";
const sections = ["details", "blocks", "appearance"] as const;
const BlockList = lazy(() => import("./block-list"));
const DesignPanel = lazy(() => import("./design-panel"));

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
  const [section, selectSection] = useDashboardSection(sections);
  const blockIcons = {
    link: Link2,
    heading: Type,
    text: AlignLeft,
    image: ImageIcon,
    socials: Share2,
  };

  const { document, setDocument, checkpoint, travel, canUndo, canRedo } = useEditorHistory(
    initial.document,
  );
  const [previewOpen, setPreviewOpen] = useState(false);
  const [selection, setSelection] = useState<{ id: string; field: string } | null>(null);
  const deferredDocument = useDeferredValue(document);
  const editItem = useMemo(
    () => (id?: string, field?: string) => {
      setPreviewOpen(false);
      setFieldError(null);
      if (!id) {
        setSelection(null);
        selectSection("details");
        requestAnimationFrame(() => {
          const input = window.document.querySelector<HTMLElement>(
            '[data-profile-field="displayName"]',
          );
          input?.focus({ preventScroll: true });
          input?.scrollIntoView({ block: "center" });
        });
        return;
      }
      const block = deferredDocument.blocks.find((item) => item.id === id);
      if (!block) return;
      selectSection("blocks");
      if (block.type === "link" || block.type === "heading")
        setSelectedGroup(block.data.groupId ?? "");

      setSelection({ id, field: field ?? "toggle" });
    },
    [deferredDocument.blocks, selectSection],
  );
  const [selectedGroup, setSelectedGroup] = useState("");
  const activeGroup =
    selectedGroup && document.linkGroups?.some((group) => group.id === selectedGroup)
      ? selectedGroup
      : "";
  const [revision, setRevision] = useState(initial.revision);
  const [notice, setNotice] = useState("");
  const [noticeIsError, setNoticeIsError] = useState(false);
  useEffect(() => {
    if (!notice || noticeIsError || !window.matchMedia("(width < 40rem)").matches) return;
    const timeout = window.setTimeout(() => setNotice(""), 5000);
    return () => window.clearTimeout(timeout);
  }, [notice, noticeIsError]);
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
  const snapshot = useMemo(() => JSON.stringify({ username, document }), [username, document]);
  const hasUnsavedChanges = snapshot !== savedSnapshot;

  const [widePreview, setWidePreview] = useState(false);
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 72rem)");
    const update = () => setWidePreview(wide.matches);
    update();
    wide.addEventListener("change", update);
    return () => wide.removeEventListener("change", update);
  }, []);
  const preview = useMemo(
    () =>
      widePreview ? (
        <PublicProfile
          preview
          activeGroup={activeGroup}
          onGroupChange={setSelectedGroup}
          onEdit={editItem}
          profile={{
            username,
            document: deferredDocument,
            publishedAt: null,
            analyticsEnabled: false,
          }}
          marketingHref="#"
        />
      ) : null,
    [widePreview, username, deferredDocument, editItem, activeGroup],
  );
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
    if (!pendingUndoFocus.current || removedBlocks.length === 0) return;
    pendingUndoFocus.current = false;
    undoButton.current?.focus();
  }, [removedBlocks]);
  useUnsavedChangesWarning(hasUnsavedChanges);
  const patchProfile = (field: "displayName" | "bio", value: string) =>
    setDocument((current) => ({ ...current, profile: { ...current.profile, [field]: value } }));
  const addBlock = (type: ProfileBlock["type"], groupId?: string) => {
    selectSection("blocks");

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
    checkpoint();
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
        setSavedSnapshot(snapshot);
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
  const moveHistory = (redo: boolean) => {
    if (busy || (redo ? !canRedo : !canUndo)) return;
    travel(redo);
    setSelection(null);
    setRemovedBlocks([]);
    setPreviousTheme(null);
    setFieldError(null);
    setNotice("");
    setReorderMessage(redo ? "Change redone" : "Change undone");
  };
  const historyShortcut = useEffectEvent(moveHistory);
  const saveShortcut = useEffectEvent(() => {
    if (!busy && hasUnsavedChanges) void save(false);
  });
  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        !(event.metaKey || event.ctrlKey) ||
        event.altKey ||
        window.document.querySelector('[role="dialog"],[role="alertdialog"]')
      )
        return;
      const key = event.key.toLowerCase();
      if (
        key === "z" &&
        !(
          event.target instanceof HTMLElement &&
          (event.target.isContentEditable || event.target.closest("input,textarea,select"))
        )
      ) {
        event.preventDefault();
        if (!event.repeat) historyShortcut(event.shiftKey);
      } else if (key === "s" && !event.shiftKey) {
        event.preventDefault();
        if (!event.repeat) saveShortcut();
      }
    }
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, []);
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
    return (
      <section
        aria-label={title}
        className={
          group === "content" ? "min-w-0" : "rounded-2xl border border-line bg-surface p-4 sm:p-5"
        }
      >
        <h3 className={group === "content" ? "sr-only" : "mb-3 text-sm font-semibold"}>{title}</h3>
        {blocks.length > 0 ? (
          <Suspense
            fallback={
              <p role="status" className="py-5 text-sm text-muted-foreground">
                Loading content…
              </p>
            }
          >
            <BlockList
              {...{
                group,
                selection,
                setSelection,
                document,
                blocks,
                setDocument,
                pendingBlockFocus,
                pendingUndoFocus,
                setRemovedBlocks,
                setReorderMessage,
                fieldError,
                setFieldError,
                uploadAsset,
              }}
              busy={busy !== null}
              advancedCustomization={initial.advancedCustomization}
              createId={(type) => newBlock(type).id}
            />
          </Suspense>
        ) : document.linkGroups?.length ? (
          <p className="mb-3 text-sm text-muted-foreground">Add a block to this group.</p>
        ) : null}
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
        ) : document.linkGroups?.length || blocks.length > 4 ? (
          <Button
            variant="secondary"
            className="mt-3 w-full border-dashed"
            disabled={busy !== null}
            onClick={() => addBlock("link", activeGroup || undefined)}
          >
            <Plus size={16} aria-hidden="true" />
            Add another link
          </Button>
        ) : null}
      </section>
    );
  };
  return (
    <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
      <main className="profile-workspace mx-auto w-full max-w-[1520px] px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:pb-8 sm:px-6 lg:px-8">
        <header className="profile-editor-header max-sm:contents sticky top-14 z-30 -mx-4 flex flex-wrap items-center justify-between gap-3 border-b border-line bg-canvas px-4 py-4 sm:-mx-6 sm:px-6 md:top-0 lg:-mx-8 lg:px-8">
          <div className="max-lg:sr-only flex min-w-0 flex-1 items-center gap-3">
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
              <p className="truncate text-xs leading-5 text-muted-foreground">
                {busy === "publish"
                  ? "Publishing…"
                  : busy === "save"
                    ? "Saving draft…"
                    : hasUnsavedChanges
                      ? "Unsaved changes"
                      : isPublished && hasUnpublishedChanges
                        ? "Saved · Ready to publish"
                        : isPublished
                          ? "Published"
                          : "Draft saved"}
              </p>
              <h1 className="mt-0.5 max-w-[220px] truncate text-lg font-semibold tracking-[-.035em]">
                {document.profile.displayName || "Your page"}
              </h1>
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 mt-1 sm:mt-0 sm:ml-auto sm:border-r sm:border-line sm:pr-3">
            <p
              role="status"
              className="flex min-w-0 items-center gap-2 text-xs font-medium text-muted-foreground sm:hidden"
            >
              <span
                className={`size-2 shrink-0 rounded-full ${hasUnsavedChanges ? "bg-amber-400" : "bg-success"}`}
              />
              <span className="truncate">
                {busy === "upload"
                  ? "Uploading…"
                  : busy === "save"
                    ? "Saving…"
                    : busy === "publish"
                      ? "Publishing…"
                      : hasUnsavedChanges
                        ? "Unsaved changes"
                        : isPublished && !hasUnpublishedChanges
                          ? "Published"
                          : "Draft saved"}
              </span>
            </p>
            <div className="flex gap-1">
              <Button
                variant="ghost"
                className="!px-3 text-xs"
                title="Undo (⌘Z / Ctrl+Z)"
                disabled={!!busy || !canUndo}
                onClick={() => moveHistory(false)}
              >
                Undo
              </Button>
              <Button
                variant="ghost"
                className="!px-3 text-xs"
                title="Redo (⌘⇧Z / Ctrl+Shift+Z)"
                disabled={!!busy || !canRedo}
                onClick={() => moveHistory(true)}
              >
                Redo
              </Button>
            </div>
          </div>
          <div className="editor-actions flex flex-wrap items-center gap-2">
            {isPublished && (hasUnpublishedChanges || hasUnsavedChanges) && (
              <a
                href={
                  customDomain
                    ? `https://${customDomain}`
                    : `/${initial.publishedUsername || username}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="hidden min-h-11 items-center gap-2 rounded-lg px-3 text-xs text-muted-foreground hover:text-ink min-[72rem]:inline-flex"
              >
                View live <ExternalLink size={14} aria-hidden="true" />
              </a>
            )}
            <DialogTrigger
              render={<Button variant="ghost" />}
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-medium text-ink hover:bg-surface-raised sm:text-sm min-[72rem]:hidden"
            >
              <Eye size={16} aria-hidden="true" /> Preview
            </DialogTrigger>
            <Button
              variant="secondary"
              aria-keyshortcuts="Meta+s Control+s"
              title="Save draft (⌘S / Ctrl+S)"
              disabled={busy !== null || !hasUnsavedChanges}
              onClick={() => void save(false)}
              className="min-h-11 shrink-0 rounded-lg border border-line bg-surface px-3 text-xs font-medium disabled:opacity-50 sm:px-5 sm:text-sm"
            >
              {busy === "save" ? "Saving…" : hasUnsavedChanges ? "Save draft" : "Saved"}
            </Button>
            {isPublished && !hasUnpublishedChanges && !hasUnsavedChanges ? (
              <a
                href={
                  publishedUrl ||
                  (customDomain
                    ? `https://${customDomain}`
                    : `/${initial.publishedUsername || username}`)
                }
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-semibold text-accent-contrast hover:bg-accent-hover sm:px-5 sm:text-sm"
              >
                View live <ExternalLink size={14} aria-hidden="true" />
              </a>
            ) : (
              <Button
                disabled={busy !== null}
                onClick={() => void save(true)}
                className="min-h-11 shrink-0 rounded-lg bg-accent px-3 text-xs font-semibold text-accent-contrast hover:bg-accent-hover disabled:opacity-50 sm:px-5 sm:text-sm"
              >
                {busy === "publish" ? "Publishing…" : "Publish"}
              </Button>
            )}
          </div>
        </header>
        {notice && (
          <div
            role={noticeIsError ? "alert" : "status"}
            className={`mt-4 max-sm:fixed max-sm:inset-x-3 max-sm:bottom-[calc(4.75rem+env(safe-area-inset-bottom))] max-sm:z-30 max-sm:max-h-[30dvh] max-sm:overflow-y-auto flex items-start justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm shadow-lg ${noticeIsError ? "text-danger" : busy ? "text-ink" : "text-success"}`}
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
        <div className="mt-1 sm:mt-4 grid items-start gap-4 min-[72rem]:grid-cols-[minmax(460px,1.1fr)_minmax(320px,1fr)] min-[72rem]:gap-5">
          <Tabs
            value={section}
            onValueChange={(value) => {
              selectSection(String(value));
              if (window.scrollY > 100) window.scrollTo({ top: 0, behavior: "instant" });
            }}
            aria-label="Page settings"
            className="min-w-0 space-y-4"
          >
            <TabsList
              aria-label="Editor sections"
              className="editor-section-tabs !grid grid-cols-3"
            >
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
                  <span className="hidden min-[370px]:inline-flex">
                    <Icon size={16} aria-hidden="true" />
                  </span>
                  {label}
                </TabsTrigger>
              ))}
            </TabsList>
            <TabsContent
              render={<article />}
              value="details"
              keepMounted
              id="details"
              className="scroll-mt-48 max-sm:rounded-none max-sm:border-0 max-sm:bg-transparent max-sm:p-0 rounded-xl border border-line sm:scroll-mt-72 lg:scroll-mt-64 bg-surface p-5 sm:p-6"
            >
              <h2 className="sr-only">Profile</h2>
              <div className="grid gap-4">
                <label className="grid content-start gap-2 text-sm font-medium">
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
                    className="editor-input h-28 sm:h-36 resize-y font-normal leading-6"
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
                    <span className="hidden sm:inline">
                      Appears below your name. Preview updates as you type.
                    </span>
                    <span className="ml-auto tabular-nums">{document.profile.bio.length}/500</span>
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
              id="blocks"
              className="min-w-0 scroll-mt-48 space-y-4 sm:scroll-mt-72 lg:scroll-mt-64"
            >
              <div role="group" aria-label="Add to page" className="grid grid-cols-5 gap-1.5">
                {(["link", "heading", "text", "image", "socials"] as const).map((type) => {
                  const Icon = blockIcons[type];
                  const label = type === "socials" ? "Social" : blockRegistry[type].label;
                  return (
                    <Button
                      key={type}
                      variant={type === "link" ? "primary" : "secondary"}
                      type="button"
                      aria-label={`Add ${blockRegistry[type].label.toLowerCase()}`}
                      title={blockRegistry[type].description}
                      disabled={busy !== null}
                      onClick={() => addBlock(type, activeGroup || undefined)}
                      className="min-w-0 !flex-col !gap-1 !rounded-xl !px-0 !py-2 !text-[11px] sm:!text-xs"
                    >
                      <Icon size={17} aria-hidden="true" />
                      {label}
                    </Button>
                  );
                })}
              </div>
              <section
                className={
                  document.linkGroups?.length
                    ? "rounded-2xl border border-line bg-surface/40 p-3 sm:p-5"
                    : "flex min-w-0 flex-col"
                }
                aria-label="Link groups"
              >
                <div
                  className={
                    document.linkGroups?.length
                      ? "flex flex-wrap items-center justify-between gap-3"
                      : "order-last mt-3 flex flex-wrap items-center justify-between gap-2 max-sm:[&>div]:hidden max-sm:[&>button]:w-full max-sm:[&>button]:bg-transparent max-sm:[&>button]:border-dashed"
                  }
                >
                  <div>
                    <h3 className="text-sm font-semibold">Groups</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Group links under tabs on your public page.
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
                    className={
                      document.linkGroups?.length
                        ? "mt-4 w-full overflow-x-auto overscroll-x-contain"
                        : "!hidden"
                    }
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
                  {[
                    { id: "", name: "Main", style: document.mainLinkStyle },
                    ...(document.linkGroups ?? []),
                  ].map((group, index) => (
                    <TabsContent
                      key={group.id}
                      value={`group:${group.id}`}
                      className={document.linkGroups?.length ? "pt-4" : ""}
                    >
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
                      {Boolean(document.linkGroups?.length) && (
                        <p className="mb-3 text-xs leading-5 text-muted-foreground">
                          Text and images are shared across all groups. Removing a group moves its
                          links and headings to Main.
                        </p>
                      )}
                      {activeGroup === group.id &&
                      (Boolean(document.linkGroups?.length) || group.style) ? (
                        <details className="design-option mb-4">
                          <summary>Button style for {group.name || "this group"}</summary>
                          <div className="pb-5">
                            <p className="mb-3 text-xs leading-5 text-muted-foreground">
                              {initial.advancedCustomization
                                ? "Changes apply to every link in this group. Individual settings take priority."
                                : "Save your page to unlock group styling."}
                            </p>
                            <LinkStyleControls
                              theme={document.theme}
                              value={group.style ?? {}}
                              disabled={busy !== null || !initial.advancedCustomization}
                              onChange={(next) => {
                                const style = Object.keys(next).length ? next : undefined;
                                setDocument((current) =>
                                  group.id
                                    ? {
                                        ...current,
                                        linkGroups: current.linkGroups?.map((item) =>
                                          item.id === group.id ? { ...item, style } : item,
                                        ),
                                      }
                                    : { ...current, mainLinkStyle: style },
                                );
                              }}
                            />
                          </div>
                        </details>
                      ) : null}
                      {activeGroup === group.id && renderBlockGroup("content")}
                    </TabsContent>
                  ))}
                </Tabs>
              </section>
              {document.blocks.some((block) => block.type === "socials") &&
                renderBlockGroup("socials")}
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
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
                <p className="text-xs text-muted-foreground">
                  {document.blocks.length
                    ? "Drag the handles to reorder blocks."
                    : "Choose a block above to get started."}
                </p>
                <LinktreeImportDialog
                  existing={document.blocks}
                  disabled={busy !== null}
                  onImport={applyLinktreeImport}
                />
              </div>
            </TabsContent>
            <TabsContent
              render={<article />}
              value="appearance"
              id="appearance"
              className="scroll-mt-48 max-sm:rounded-none max-sm:border-0 max-sm:bg-transparent max-sm:p-0 rounded-xl border border-line sm:scroll-mt-72 lg:scroll-mt-64 bg-surface p-5 sm:p-6"
            >
              <Suspense
                fallback={
                  <p role="status" className="text-sm text-muted-foreground">
                    Loading design controls…
                  </p>
                }
              >
                <DesignPanel
                  {...{ document, setDocument, previousTheme, setPreviousTheme }}
                  busy={busy !== null}
                  advancedCustomization={initial.advancedCustomization}
                />
              </Suspense>
            </TabsContent>
          </Tabs>
          <aside
            aria-label="Live page preview"
            className="hidden min-[72rem]:sticky min-[72rem]:top-24 min-[72rem]:block"
          >
            <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_16px_48px_-24px_rgba(0,0,0,0.8)]">
              <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
                <div>
                  <h2 className="text-sm font-medium">Draft preview</h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">Select an item to edit it</p>
                </div>
                <DialogTrigger
                  render={<Button variant="secondary" />}
                  className="min-h-11 rounded-lg border border-line px-3 text-xs hover:bg-surface-raised"
                >
                  Expand
                </DialogTrigger>
              </div>
              <div className="editor-canvas p-5">
                <div className="mx-auto max-h-[calc(100dvh-17rem)] min-h-72 max-w-[390px] overflow-y-auto overscroll-contain rounded-[1.75rem] border border-white/10 shadow-xl [scrollbar-width:thin]">
                  {preview}
                </div>
              </div>
              <p className="flex items-center gap-2 border-t border-line px-4 py-3 text-xs leading-5 text-muted-foreground">
                <span
                  className={`size-1.5 shrink-0 rounded-full ${hasUnsavedChanges ? "bg-amber-400" : "bg-success"}`}
                />
                {hasUnsavedChanges
                  ? "Unsaved changes"
                  : isPublished && !hasUnpublishedChanges
                    ? "Published"
                    : "Draft saved"}{" "}
                · ⌘S / Ctrl+S to save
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
        <DialogContent
          variant="fullscreen"
          finalFocus={() => (window.document.activeElement?.closest("main") ? false : true)}
        >
          <div className="flex shrink-0 items-center justify-between border-b border-line px-5 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
            <div>
              <DialogTitle className="text-sm font-medium">Draft preview</DialogTitle>
              <DialogDescription className="mt-0.5 text-xs text-muted-foreground">
                Tap an item to edit it. Links won’t open.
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
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-surface-raised sm:p-4">
            <div className="mx-auto w-full max-w-[960px] overflow-clip sm:rounded-xl sm:border sm:border-line">
              <PublicProfile
                preview
                activeGroup={activeGroup}
                onGroupChange={setSelectedGroup}
                onEdit={editItem}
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
