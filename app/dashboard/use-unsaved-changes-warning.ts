"use client";

import { useEffect } from "react";

/** Warn before leaving a page that has changes the user has not saved. */
export function useUnsavedChangesWarning(enabled: boolean, skipWarning?: { current: boolean }) {
  useEffect(() => {
    if (!enabled) return;

    const warnBeforeLeaving = (event: BeforeUnloadEvent) => {
      if (!skipWarning?.current) event.preventDefault();
    };

    const warnBeforeNavigation = (event: MouseEvent) => {
      if (
        skipWarning?.current ||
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

    const warnBeforePageSwitch = (event: SubmitEvent) => {
      if (
        skipWarning?.current ||
        !(event.target instanceof HTMLFormElement) ||
        !event.target.hasAttribute("data-page-switch")
      )
        return;
      if (!window.confirm("You have unsaved changes. Leave without saving your draft?")) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    window.addEventListener("beforeunload", warnBeforeLeaving);
    window.document.addEventListener("submit", warnBeforePageSwitch, true);
    window.document.addEventListener("click", warnBeforeNavigation, true);
    return () => {
      window.removeEventListener("beforeunload", warnBeforeLeaving);
      window.document.removeEventListener("submit", warnBeforePageSwitch, true);
      window.document.removeEventListener("click", warnBeforeNavigation, true);
    };
  }, [enabled, skipWarning]);
}
