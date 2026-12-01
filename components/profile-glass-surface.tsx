"use client";

import { Glass } from "glisse";
import type { CSSProperties, ReactNode } from "react";
import { defaultGlassSettings, type GlassSettings } from "@/lib/profile/theme";

export function ProfileGlassSurface({
  settings,
  children,
}: {
  settings: GlassSettings;
  children: ReactNode;
}) {
  return (
    <Glass
      interactive={settings.swell}
      className="profile-glisse-surface"
      onPointerMove={(event) => {
        if (event.pointerType !== "mouse") return;
        const box = event.currentTarget.getBoundingClientRect();
        event.currentTarget.style.setProperty("--lg-x", `${event.clientX - box.left}px`);
        event.currentTarget.style.setProperty("--lg-y", `${event.clientY - box.top}px`);
      }}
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
    >
      {children}
    </Glass>
  );
}
