"use client";

import { useEffect, useRef, useState } from "react";
import { normalizeWebAddress, publicFaviconHostSchema, webLinkSchema } from "@/lib/profile/url";

type Status = "idle" | "checking" | "unavailable";
const MAX_HTML_BYTES = 256 * 1024;

export async function readTitle(url: string, signal: AbortSignal): Promise<string | null> {
  const response = await fetch(url, {
    signal,
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
    headers: { Accept: "text/html" },
  });
  if (!response.ok || !response.headers.get("content-type")?.toLowerCase().includes("text/html"))
    throw new Error("The page did not return HTML.");
  if (!response.body) throw new Error("The page returned no content.");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let html = "";
  let bytes = 0;
  try {
    while (bytes < MAX_HTML_BYTES) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = value.subarray(0, MAX_HTML_BYTES - bytes);
      bytes += chunk.byteLength;
      html += decoder.decode(chunk, { stream: true });
      if (/<\/title\s*>/i.test(html) || /<\/head\s*>/i.test(html)) break;
    }
  } finally {
    await reader.cancel();
    reader.releaseLock();
  }
  const match = /<title\b[^>]*>([\s\S]*?)<\/title\s*>/i.exec(html);
  if (!match) return null;
  const textarea = document.createElement("textarea");
  textarea.innerHTML = match[1];
  return textarea.value.replace(/\s+/g, " ").trim().slice(0, 120) || null;
}

export function useLinkTitle(url: string, title: string, onTitle: (value: string) => void): Status {
  const [status, setStatus] = useState<Status>("idle");
  const callback = useRef(onTitle);
  callback.current = onTitle;

  useEffect(() => {
    if (title.trim() || !url.trim()) {
      setStatus("idle");
      return;
    }
    const parsed = webLinkSchema.safeParse(normalizeWebAddress(url));
    if (!parsed.success) {
      setStatus("idle");
      return;
    }
    const destination = new URL(parsed.data);
    if (destination.port || !publicFaviconHostSchema.safeParse(destination.hostname).success) {
      setStatus("unavailable");
      return;
    }
    const controller = new AbortController();
    let active = true;
    setStatus("checking");
    const timer = window.setTimeout(async () => {
      const timeout = window.setTimeout(() => controller.abort(), 5000);
      try {
        const found = await readTitle(destination.href, controller.signal);
        if (!active) return;
        if (found) {
          setStatus("idle");
          callback.current(found);
        } else {
          setStatus("unavailable");
        }
      } catch {
        if (active) setStatus("unavailable");
      } finally {
        window.clearTimeout(timeout);
      }
    }, 700);
    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [url, title]);

  return status;
}
