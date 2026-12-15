"use client";

import { useEffect, useRef, useState } from "react";
import { GlassLayer } from "@/components/liquid-glass/glass-layer";
import type { GlassSettings } from "@/lib/profile/theme";

// One viewport observer and one preference listener per document, regardless of link count.
const surfaces = new Map<Element, (visible: boolean) => void>();
let observer: IntersectionObserver | undefined;
let transparency: MediaQueryList | undefined;

function refreshSurfaces() {
  observer?.disconnect();
  for (const [surface, setNear] of surfaces) {
    if (transparency?.matches) setNear(false);
    else observer?.observe(surface);
  }
}

function observeSurface(surface: Element, setNear: (visible: boolean) => void) {
  if (!observer) {
    transparency = window.matchMedia("(prefers-reduced-transparency: reduce)");
    transparency.addEventListener("change", refreshSurfaces);
    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          surfaces.get(entry.target)?.(entry.isIntersecting && !transparency?.matches);
      },
      { rootMargin: "240px 0px" },
    );
  }
  surfaces.set(surface, setNear);
  if (!transparency?.matches) observer.observe(surface);
  return () => {
    observer?.unobserve(surface);
    surfaces.delete(surface);
    if (!surfaces.size) {
      observer?.disconnect();
      transparency?.removeEventListener("change", refreshSurfaces);
      observer = undefined;
      transparency = undefined;
    }
  };
}

// Only allocate glass canvases near the viewport. Leave native link gestures
// and the press transform on the parent, outside the renderer's event target.
export function ProfileLinkGlass({
  glass,
  background,
  accent,
}: {
  glass: GlassSettings;
  background?: string;
  accent?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const surface = ref.current;
    if (!surface || !window.IntersectionObserver) return;
    return observeSurface(surface, setNear);
  }, []);

  return (
    <span ref={ref} aria-hidden="true" className="profile-link-glass" data-glass-host="">
      {near && (
        <GlassLayer
          backdrop=".public-profile"
          tint={background ? Math.max(0.72, glass.tint) : glass.tint}
          blur={glass.blur}
          swell={false}
          pull={false}
          optics={{
            tintColor: background ?? glass.tintColor ?? "#ffffff",
            borderColor: accent ?? "#ffffff",
            borderAlpha: accent ? 0.45 : 0.12,
            light: glass.light ?? 0.8,
            rim: glass.rim ?? 0.8,
            bevel: 0.42,
            inner: 0.24,
            reflection: glass.reflection ?? 0.5,
            refraction: glass.refraction,
            saturation: glass.saturation ?? 1,
            shadow: glass.shadow ?? 0.25,
            mirror: 0,
            dispersion: 0.04,
          }}
        />
      )}
    </span>
  );
}
