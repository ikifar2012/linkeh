"use client";

import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";

export function ProfileEntranceOverlay() {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const overlay = ref.current;
    if (!overlay) return;

    const hide = () => {
      overlay.hidden = true;
    };
    const hideInBackground = () => {
      if (document.hidden) hide();
    };
    hideInBackground();
    document.addEventListener("visibilitychange", hideInBackground);
    window.addEventListener("pagehide", hide);
    return () => {
      document.removeEventListener("visibilitychange", hideInBackground);
      window.removeEventListener("pagehide", hide);
    };
  }, []);

  return <div ref={ref} aria-hidden="true" className="profile-entrance-overlay" />;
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
