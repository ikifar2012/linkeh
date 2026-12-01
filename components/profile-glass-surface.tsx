"use client";

import { Glass } from "glisse";
import type { CSSProperties } from "react";
import { defaultGlassSettings, type GlassSettings } from "@/lib/profile/theme";

export function ProfileGlassSurface({ settings }: { settings: GlassSettings }) {
  return (
    <Glass
      aria-hidden="true"
      className="profile-glisse-surface"
      variant="clear"
      tint={`color-mix(in srgb, ${settings.tintColor ?? "var(--profile-highlight)"} ${Math.round(settings.tint * 100)}%, transparent)`}
      style={
        {
          "--lg-blur":
            settings.blur === defaultGlassSettings.blur ? undefined : `${settings.blur}px`,
          "--lg-glass-bend": settings.refraction,
          "--lg-rim-shine": settings.rim,
        } as CSSProperties
      }
    />
  );
}
