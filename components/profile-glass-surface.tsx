"use client";

import { Glass } from "glisse";
import type { CSSProperties } from "react";
import { defaultGlassSettings, type GlassSettings } from "@/lib/profile/theme";

export function ProfileGlassSurface({ settings }: { settings: GlassSettings }) {
  return (
    <Glass
      aria-hidden="true"
      className="profile-glisse-surface"
      variant="regular"
      style={
        {
          "--lg-glass": settings.tintColor
            ? `color-mix(in srgb, ${settings.tintColor} ${Math.round(settings.tint * 100)}%, transparent)`
            : undefined,
          "--lg-blur":
            settings.blur === defaultGlassSettings.blur ? undefined : `${settings.blur}px`,
          "--lg-glass-bend": settings.refraction,
          "--lg-rim-shine": settings.rim,
        } as CSSProperties
      }
    />
  );
}
