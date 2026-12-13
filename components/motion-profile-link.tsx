"use client";

import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";

export function ProfileEntranceOverlay() {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const overlay = ref.current;
    if (!overlay) return;

    const profile = overlay.closest<HTMLElement>(".public-profile");
    const hide = () => {
      if (profile) {
        profile.dataset.return = "";
        // Finish only the interrupted switch. Future group changes still animate.
        for (const entry of profile.querySelectorAll(".profile-group-entry")) {
          for (const animation of entry.getAnimations()) animation.finish();
        }
      }
      overlay.hidden = true;
    };
    const hideInBackground = () => {
      if (document.hidden) hide();
    };
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) hide();
    };
    const navigation = performance.getEntriesByType("navigation")[0] as
      PerformanceNavigationTiming | undefined;
    if (
      navigation?.type === "back_forward" &&
      new URL(navigation.name).pathname === location.pathname
    )
      hide();
    hideInBackground();
    window.addEventListener("pageshow", restore);
    document.addEventListener("visibilitychange", hideInBackground);
    window.addEventListener("pagehide", hide);
    return () => {
      document.removeEventListener("visibilitychange", hideInBackground);
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", restore);
    };
  }, []);

  return (
    <div ref={ref} aria-hidden="true" data-glass-skip="" className="profile-entrance-overlay" />
  );
}

// Keep the first-paint CSS timeline through hydration. Focusing a delayed link
// reveals it immediately and keeps it visible after focus moves away.
export function MotionProfileItem({ delay, children }: { delay: number; children: ReactNode }) {
  return (
    <div
      className="motion-profile-item"
      onFocusCapture={(event) => {
        event.currentTarget.dataset.motionReady = "";
      }}
      style={{ "--profile-enter-delay": `${delay}ms` } as CSSProperties}
    >
      {children}
    </div>
  );
}
