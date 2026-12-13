"use client";

import { useCallback, useEffect, useState } from "react";

/** Keep editor tabs, command links and browser history in sync without jumping to a hidden panel. */
export function useDashboardSection(sections: readonly string[]) {
  const [section, setSection] = useState(sections[0]);
  useEffect(() => {
    const sync = () => {
      const key = window.location.hash.slice(1);
      setSection(sections.includes(key) ? key : sections[0]);
    };
    sync();
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
    };
  }, [sections]);

  const selectSection = useCallback(
    (next: string) => {
      if (!sections.includes(next)) return;
      setSection(next);
      if (window.location.hash === `#${next}`) return;
      const oldURL = window.location.href;
      window.history.pushState(window.history.state, "", `#${next}`);
      window.dispatchEvent(
        new HashChangeEvent("hashchange", { oldURL, newURL: window.location.href }),
      );
    },
    [sections],
  );
  return [section, selectSection] as const;
}
