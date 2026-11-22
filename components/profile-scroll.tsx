"use client";

import { useEffect, useRef } from "react";
import { motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import type { ProfileDocument } from "@/lib/profile/schema";

function useHeroScroll() {
  const ref = useRef<HTMLDivElement>(null);
  const progress = useMotionValue(0);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const node = ref.current;
    const profile = node?.closest(".public-profile");
    const hero = profile?.querySelector<HTMLElement>(".profile-hero");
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
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    target.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      target.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [progress, reducedMotion]);

  return { ref, progress };
}

export function ProfileScrollFrost() {
  const { ref, progress } = useHeroScroll();
  const opacity = useTransform(progress, [0, 0.7], [0, 1]);
  return (
    <motion.div ref={ref} aria-hidden="true" className="profile-hero-frost" style={{ opacity }} />
  );
}

export function ProfileScrollBar({ profile }: { profile: ProfileDocument["profile"] }) {
  const { ref, progress } = useHeroScroll();
  const opacity = useTransform(progress, [0.55, 0.9], [0, 1]);
  const y = useTransform(progress, [0.55, 0.9], [-8, 0]);
  return (
    <div ref={ref} className="profile-scroll-anchor" aria-hidden="true">
      <motion.div className="profile-scroll-bar" style={{ opacity, y }}>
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
