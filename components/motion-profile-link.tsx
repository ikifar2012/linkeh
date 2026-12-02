"use client";

import { animate } from "motion/react";
import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
} from "react";

const ENTRANCE_DURATION = 850;

const EntranceContext = createContext<{ startedAt: number | null } | null>(null);

export function ProfileEntranceProvider({ children }: { children: ReactNode }) {
  const entrance = useRef<{ startedAt: number | null }>({ startedAt: null });
  return <EntranceContext.Provider value={entrance.current}>{children}</EntranceContext.Provider>;
}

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

  return (
    <div ref={ref} aria-hidden="true" data-glass-skip="" className="profile-entrance-overlay" />
  );
}

/** CSS starts the entrance on first paint; Motion takes over without resetting it. */
export function MotionProfileItem({ delay, children }: { delay: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const entrance = useContext(EntranceContext);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || !entrance || element.closest("[data-preview]")) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const fallback = element
      .getAnimations()
      .find(
        (item): item is CSSAnimation =>
          "animationName" in item && item.animationName === "profile-arrival",
      );
    const elapsed = typeof fallback?.currentTime === "number" ? fallback.currentTime : 0;
    const current = getComputedStyle(element);
    const opacity = Number.parseFloat(current.opacity);
    const transform = current.transform === "none" ? "matrix(1, 0, 0, 1, 0, 0)" : current.transform;
    const filter = current.filter === "none" ? "blur(0px)" : current.filter;
    const now = performance.now();
    entrance.startedAt ??= now - elapsed;
    element.dataset.motionReady = "";

    // Later group changes should be immediate, and a finished fallback must never restart.
    if (!fallback || now - entrance.startedAt > 1500 || elapsed >= delay + ENTRANCE_DURATION)
      return;
    const animation = animate(
      element,
      {
        opacity: [opacity, 1],
        transform: [transform, "matrix(1, 0, 0, 1, 0, 0)"],
        filter: [filter, "blur(0px)"],
      },
      {
        delay: Math.max(0, delay - elapsed) / 1000,
        duration: Math.max(0, ENTRANCE_DURATION - Math.max(0, elapsed - delay)) / 1000,
        ease: [0.23, 1, 0.32, 1],
      },
    );
    const showOnFocus = () => animation.complete();
    element.addEventListener("focusin", showOnFocus);
    void animation.then(() => {
      element.removeEventListener("focusin", showOnFocus);
      animation.cancel();
    });
    return () => {
      element.removeEventListener("focusin", showOnFocus);
      animation.cancel();
    };
  }, [delay, entrance]);

  return (
    <div
      ref={ref}
      className="motion-profile-item"
      style={{ "--profile-enter-delay": `${delay}ms` } as CSSProperties}
    >
      {children}
    </div>
  );
}
