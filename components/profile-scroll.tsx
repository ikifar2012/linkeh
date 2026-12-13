"use client";

import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type MotionValue,
} from "motion/react";
import type { ProfileDocument } from "@/lib/profile/schema";

const HeroScrollContext = createContext<MotionValue<number> | null>(null);

export function ProfileScrollProvider({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const progress = useMotionValue(0);
  const reducedMotion = useReducedMotion();

  // One listener for all links. Never capture the pointer or suppress native link previews.
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    let pressed: HTMLElement | null = null;
    let started = 0;
    let timer = 0;
    function release() {
      window.clearTimeout(timer);
      pressed?.removeAttribute("data-pressed");
      pressed = null;
    }
    function finish() {
      if (!pressed) return;
      // Even a tap shorter than one frame should have a visible downstroke.
      window.clearTimeout(timer);
      timer = window.setTimeout(release, Math.max(0, 90 - (performance.now() - started)));
    }
    function press(event: PointerEvent | KeyboardEvent) {
      if (!(event.target instanceof Element)) return;
      if (event instanceof KeyboardEvent) {
        if (
          event.repeat ||
          (event.key !== "Enter" && !(event.key === " " && event.target.closest("button")))
        )
          return;
      } else if (!event.isPrimary || event.button !== 0) return;
      release();
      started = performance.now();
      pressed = event.target.closest<HTMLElement>(
        "a.profile-link, button.profile-link, a.profile-social",
      );
      pressed?.setAttribute("data-pressed", "");
    }
    function suspend() {
      const target = pressed;
      release();
      // Do not leave a paused release transform in the browser's page snapshot.
      if (target) {
        for (const animation of target.getAnimations()) {
          if ("transitionProperty" in animation) animation.finish();
        }
      }
    }
    const controller = new AbortController();
    const options = { signal: controller.signal, capture: true, passive: true };
    node.addEventListener("pointerdown", press, options);
    node.addEventListener("keydown", press, options);
    for (const event of ["pointerup", "keyup", "touchend"]) {
      window.addEventListener(event, finish, options);
    }
    for (const event of [
      "pageshow",
      "pointercancel",
      "contextmenu",
      "dragstart",
      "scroll",
      "touchcancel",
    ]) {
      window.addEventListener(event, release, options);
    }
    window.addEventListener("blur", suspend, { signal: controller.signal });
    window.addEventListener("pagehide", suspend, options);
    document.addEventListener("visibilitychange", suspend, options);
    return () => {
      controller.abort();
      release();
    };
  }, []);

  useEffect(() => {
    const node = ref.current;
    const hero = node?.querySelector<HTMLElement>(".profile-hero");
    if (!node || !hero) return;

    let parent = node.parentElement;
    while (parent && parent !== document.body) {
      const overflow = getComputedStyle(parent).overflowY;
      if (overflow === "auto" || overflow === "scroll") break;
      parent = parent.parentElement;
    }
    const scrollRoot = parent && parent !== document.body ? parent : null;
    const target = scrollRoot ?? window;
    let frame = 0;
    const update = () => {
      frame = 0;
      const top = scrollRoot?.getBoundingClientRect().top ?? 0;
      const bounds = hero.getBoundingClientRect();
      const value = Math.max(0, Math.min(1, (top - bounds.top) / Math.max(1, bounds.height - 72)));
      progress.set(reducedMotion ? (value >= 0.75 ? 1 : 0) : value);
    };
    const schedule = () => {
      if (!frame && !document.hidden) frame = requestAnimationFrame(update);
    };
    const refreshOnVisibility = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      schedule();
    };
    update();
    target.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    window.addEventListener("pageshow", refreshOnVisibility);
    document.addEventListener("visibilitychange", refreshOnVisibility);
    const observer = new ResizeObserver(schedule);
    observer.observe(hero);
    return () => {
      target.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("pageshow", refreshOnVisibility);
      document.removeEventListener("visibilitychange", refreshOnVisibility);
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, [progress, reducedMotion]);

  return (
    <HeroScrollContext.Provider value={progress}>
      <div ref={ref}>{children}</div>
    </HeroScrollContext.Provider>
  );
}

function useHeroScroll() {
  const progress = useContext(HeroScrollContext);
  if (!progress) throw new Error("Profile scroll effects require ProfileScrollProvider");
  return progress;
}

export function ProfileScrollFrost() {
  const progress = useHeroScroll();
  const opacity = useTransform(progress, [0, 0.7], [0, 1]);
  return <motion.div aria-hidden="true" className="profile-hero-frost" style={{ opacity }} />;
}

export function ProfileScrollBar({ profile }: { profile: ProfileDocument["profile"] }) {
  const progress = useHeroScroll();
  const reducedMotion = useReducedMotion();
  const opacity = useTransform(progress, [0.55, 0.9], [0, 1]);
  const y = useTransform(progress, [0.55, 0.9], [-8, 0]);
  return (
    <div className="profile-scroll-anchor" aria-hidden="true">
      <motion.div className="profile-scroll-bar" style={{ opacity, y: reducedMotion ? 0 : y }}>
        <div className="profile-scroll-identity">
          {profile.avatar && (
            <span className="profile-scroll-avatar">
              <img
                src={profile.avatar}
                alt=""
                style={{
                  objectPosition: `${profile.avatarPosition?.x ?? 50}% ${profile.avatarPosition?.y ?? 20}%`,
                  scale: profile.avatarZoom ?? 1,
                  transformOrigin: `${profile.avatarPosition?.x ?? 50}% ${profile.avatarPosition?.y ?? 20}%`,
                }}
              />
            </span>
          )}
          <span className="profile-scroll-name">{profile.displayName || "Your name"}</span>
        </div>
      </motion.div>
    </div>
  );
}
