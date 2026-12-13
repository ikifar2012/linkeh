"use client";
import { type Dispatch, type SetStateAction, type RefObject, useEffect } from "react";
import type { ProfileBlock, ProfileDocument } from "@/lib/profile/schema";
import { blockRegistry } from "@/lib/profile/registry";
import { SortableBlock } from "./sortable-block";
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

type FieldError = { blockId: string; field: string; message: string };
export default function BlockList({
  group,
  selection,
  setSelection,
  document,
  blocks,
  setDocument,
  busy,
  pendingBlockFocus,
  pendingUndoFocus,
  setRemovedBlocks,
  setReorderMessage,
  fieldError,
  setFieldError,
  advancedCustomization,
  uploadAsset,
  createId,
}: {
  setSelection: (value: null) => void;
  selection: { id: string; field: string } | null;
  group: "socials" | "content";
  document: ProfileDocument;
  blocks: ProfileBlock[];
  setDocument: Dispatch<SetStateAction<ProfileDocument>>;
  busy: boolean;
  pendingBlockFocus: RefObject<{ id: string; field: string } | null>;
  pendingUndoFocus: RefObject<boolean>;
  setRemovedBlocks: Dispatch<SetStateAction<Array<{ block: ProfileBlock; index: number }>>>;
  setReorderMessage: (message: string) => void;
  fieldError: FieldError | null;
  setFieldError: (error: FieldError | null) => void;
  advancedCustomization: boolean;
  uploadAsset: (file: File, blockId: string) => Promise<string | null>;
  createId: (type: ProfileBlock["type"]) => string;
}) {
  useEffect(() => {
    const target = pendingBlockFocus.current;
    if (!target) return;
    const input = window.document.querySelector<HTMLElement>(
      `[data-block-id="${window.CSS.escape(target.id)}"] [data-editor-field="${window.CSS.escape(target.field)}"]`,
    );
    if (input) {
      pendingBlockFocus.current = null;
      input.focus({ preventScroll: true });
      input.scrollIntoView({ block: "center" });
    }
  }, [document.blocks, pendingBlockFocus]);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const reorderGroup = (ordered: ProfileBlock[]) => {
    const ids = new Set(ordered.map((block) => block.id));
    setDocument((current) => {
      let index = 0;
      return {
        ...current,
        blocks: current.blocks.map((block) => (ids.has(block.id) ? ordered[index++] : block)),
      };
    });
  };
  return (
    <DndContext
      id={`profile-${group}`}
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={({ active, over }) => {
        if (!over || active.id === over.id) return;
        const oldIndex = blocks.findIndex((block) => block.id === active.id);
        const newIndex = blocks.findIndex((block) => block.id === over.id);
        if (oldIndex >= 0 && newIndex >= 0) reorderGroup(arrayMove(blocks, oldIndex, newIndex));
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
              setSelection={setSelection}
              selection={selection?.id === block.id ? selection : null}
              mainLinkStyle={document.mainLinkStyle}
              linkGroups={document.linkGroups ?? []}
              theme={document.theme}
              busy={busy}
              position={index}
              total={blocks.length}
              onDuplicate={() => {
                const duplicate = {
                  ...structuredClone(block),
                  id: createId(block.type),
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
              advancedCustomization={advancedCustomization}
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
  );
}
