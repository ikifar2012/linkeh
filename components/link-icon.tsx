"use client";

import { useCallback, useState } from "react";
import Globe from "lucide-react/icons/globe";
import { SocialIcon } from "@/components/social-icon";
import {
  linkHostname,
  linkIconPath,
  publicFaviconHost,
  socialPlatformForHost,
} from "@/lib/profile/link-icons";

export function LinkIcon({
  url,
  className = "profile-link-mark",
}: {
  url: string;
  className?: string;
}) {
  const [failedHost, setFailedHost] = useState<string | null>(null);
  const [loadedHost, setLoadedHost] = useState<string | null>(null);
  const hostname = linkHostname(url);
  const platform = socialPlatformForHost(hostname);
  const host = platform ? undefined : publicFaviconHost(hostname ?? "");
  const attachImage = useCallback(
    (image: HTMLImageElement | null) => {
      if (!image || !host || !image.complete) return;
      if (image.naturalWidth > 0) setLoadedHost(host);
      else setFailedHost(host);
    },
    [host],
  );
  return (
    <span aria-hidden="true" className={`relative ${className}`}>
      {platform ? (
        <SocialIcon platform={platform} />
      ) : (
        <>
          <span className={host && loadedHost === host && failedHost !== host ? "invisible" : ""}>
            {host ? (
              host
                .replace(/^www\./, "")
                .slice(0, 1)
                .toUpperCase()
            ) : (
              <Globe size={18} />
            )}
          </span>
          {host && failedHost !== host && (
            <img
              ref={attachImage}
              src={linkIconPath(host)}
              alt=""
              width={36}
              height={36}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onLoad={() => setLoadedHost(host)}
              onError={() => setFailedHost(host)}
              className={`absolute top-1/2 left-1/2 size-full -translate-x-1/2 -translate-y-1/2 rounded-[10px] object-contain ${loadedHost === host ? "opacity-100" : "opacity-0"}`}
            />
          )}
        </>
      )}
    </span>
  );
}
