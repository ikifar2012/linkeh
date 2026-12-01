"use client";

import { Glass } from "glisse";
import type { CSSProperties } from "react";
import type { GlassSettings } from "@/lib/profile/theme";

export function ProfileGlassSurface({ settings }: { settings: GlassSettings }) {
  return (
    <Glass
      aria-hidden="true"
      className="profile-glisse-surface"
      variant="regular"
      tint={settings.tintColor}
      style={
        {
          "--lg-glass": `color-mix(in srgb, ${settings.tintColor ?? "var(--profile-bg)"} ${Math.round(settings.tint * 100)}%, transparent)`,
          "--lg-blur": `${settings.blur}px`,
          "--lg-glass-bend": settings.refraction,
          "--lg-rim-shine": settings.rim ?? 0.8,
        } as CSSProperties
      }
    />
  );
}
