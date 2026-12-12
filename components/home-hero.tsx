"use client";

import { useRef, type PointerEvent, type ReactNode } from "react";

export function HomeHero({ children }: { children: ReactNode }) {
  const glow = useRef<HTMLDivElement>(null);
  function moveGlow(event: PointerEvent<HTMLElement>) {
    if (
      event.pointerType === "touch" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const offset = (event.clientX - bounds.left - bounds.width / 2) * 0.1;
    if (glow.current) glow.current.style.transform = `translate3d(${offset}px, 0, 0)`;
  }
  function resetGlow() {
    if (glow.current) glow.current.style.transform = "";
  }
  return (
    <section
      onPointerMove={moveGlow}
      onPointerLeave={resetGlow}
      className="home-hero relative isolate flex min-h-svh items-center overflow-hidden px-5 pb-16 pt-32 sm:px-10 sm:pt-36"
    >
      <div ref={glow} aria-hidden="true" className="home-hero-glow" />
      {children}
    </section>
  );
}
