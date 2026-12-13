import { useCallback, useRef, useState, type SetStateAction } from "react";
import type { ProfileDocument } from "@/lib/profile/schema";

type History = {
  past: ProfileDocument[];
  present: ProfileDocument;
  future: ProfileDocument[];
  batch: number;
};

// Reuse unchanged branches of immutable documents. Group typing, never discrete actions.
export function useEditorHistory(initial: ProfileDocument) {
  const [history, setHistory] = useState<History>({
    past: [],
    present: initial,
    future: [],
    batch: 0,
  });
  const batch = useRef(0);
  const last = useRef<{ field: Element; time: number } | null>(null);
  const checkpoint = useCallback(() => {
    last.current = null;
  }, []);
  const setDocument = useCallback((action: SetStateAction<ProfileDocument>) => {
    const field = window.document.activeElement;
    const time = performance.now();
    if (
      !field ||
      !field.matches("textarea,input:not([type=checkbox]):not([type=radio]),[role=slider]") ||
      last.current?.field !== field ||
      time - last.current.time > 700
    )
      batch.current++;
    last.current = field ? { field, time } : null;
    const group = batch.current;
    setHistory((current) => {
      const next = typeof action === "function" ? action(current.present) : action;
      if (next === current.present) return current;
      return {
        past:
          current.batch === group ? current.past : [...current.past.slice(-39), current.present],
        present: next,
        future: [],
        batch: group,
      };
    });
  }, []);
  function travel(redo: boolean) {
    checkpoint();
    setHistory((current) => {
      const next = redo ? current.future[0] : current.past.at(-1);
      if (!next) return current;
      return {
        past: redo ? [...current.past, current.present] : current.past.slice(0, -1),
        present: next,
        future: redo ? current.future.slice(1) : [current.present, ...current.future],
        batch: 0,
      };
    });
  }
  return {
    document: history.present,
    setDocument,
    checkpoint,
    travel,
    canUndo: !!history.past.length,
    canRedo: !!history.future.length,
  };
}
