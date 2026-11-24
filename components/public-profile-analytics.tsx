"use client";

import { useEffect, useRef } from "react";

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

export function ViewTracker({ username }: { username: string }) {
  const trackedUsername = useRef<string | null>(null);
  useEffect(() => {
    if (trackedUsername.current === username) return;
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
  "data-glass-host"?: string;
}) {
  function trackClick() {
    void fetch("/api/analytics/events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username, kind: "click", blockId }),
      keepalive: true,
    }).catch(() => {});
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
      onClick={trackClick}
      onAuxClick={(event) => {
        if (event.button === 1) trackClick();
      }}
    >
      {children}
    </a>
  );
}
