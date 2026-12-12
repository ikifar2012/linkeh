"use client";

import { useEffect, useRef } from "react";
import { socialTargetKey } from "@/lib/profile/social-analytics";

function isHomePreview() {
  return (
    window.self !== window.top &&
    new URLSearchParams(window.location.search).get("preview") === "home"
  );
}

function getReferrerOrigin(): string | undefined {
  try {
    const referrer = new URL(document.referrer);
    return referrer.protocol === "https:" || referrer.protocol === "http:"
      ? referrer.origin
      : undefined;
  } catch {
    return undefined;
  }
}

export function trackProfileLinkClick(username: string, blockId: string, socialKey?: string) {
  if (isHomePreview()) return;
  void fetch("/api/analytics/events", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username, kind: "click", blockId, socialKey }),
    keepalive: true,
  }).catch(() => {});
}

export function ViewTracker({ username }: { username: string }) {
  const trackedUsername = useRef<string | null>(null);
  useEffect(() => {
    if (trackedUsername.current === username || isHomePreview()) return;
    trackedUsername.current = username;
    void fetch("/api/analytics/events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      // Send only the origin. The server persists only its hostname, never the
      // referring page path, query, or fragment.
      body: JSON.stringify({ username, kind: "view", referrerOrigin: getReferrerOrigin() }),
      keepalive: true,
    }).catch(() => {});
  }, [username]);
  return null;
}

export function TrackedLink({
  username,
  blockId,
  href,
  children,
  style,
  className,
  target,
  ariaLabel,
  socialTarget,
  "data-glass-host": glassHost,
}: {
  username: string;
  blockId: string;
  href: string;
  children: React.ReactNode;
  style?: React.CSSProperties;
  className?: string;
  target?: "_blank";
  ariaLabel?: string;
  socialTarget?: { platform: string; url: string };
  "data-glass-host"?: string;
}) {
  async function trackClick() {
    let socialKey: string | undefined;
    if (socialTarget) {
      try {
        socialKey = await socialTargetKey(socialTarget.platform, socialTarget.url);
      } catch {
        /* Track the block if hashing is unavailable. */
      }
    }
    trackProfileLinkClick(username, blockId, socialKey);
  }
  return (
    <a
      href={href}
      data-glass-host={glassHost}
      style={style}
      className={className}
      target={target}
      rel={target ? "noopener noreferrer" : undefined}
      aria-label={ariaLabel}
      onClick={() => void trackClick()}
      onAuxClick={(event) => {
        if (event.button === 1) void trackClick();
      }}
    >
      {children}
    </a>
  );
}
