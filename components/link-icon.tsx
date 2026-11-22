"use client";

import { useCallback, useState } from "react";
import { Globe } from "lucide-react";
import { SocialIcon } from "@/components/social-icon";
import { linkHostname, publicFaviconHost, socialPlatformForLink } from "@/lib/profile/link-icons";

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
  const host = publicFaviconHost(hostname ?? "");
  const platform = socialPlatformForLink(url);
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
              src={`/api/link-icon?host=${encodeURIComponent(host)}`}
              alt=""
              width={20}
              height={20}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onLoad={() => setLoadedHost(host)}
              onError={() => setFailedHost(host)}
              className={`absolute top-1/2 left-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-sm object-contain ${loadedHost === host ? "opacity-100" : "opacity-0"}`}
            />
          )}
        </>
      )}
    </span>
  );
}
