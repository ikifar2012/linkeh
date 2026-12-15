/** Match post IDs, never usernames, tracking parameters or partial URLs. */
export function socialPost(value: string) {
  if (value.length > 2048) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
  const host = url.hostname.replace(/^www\./, "");
  const path = url.pathname;
  if (["x.com", "twitter.com", "mobile.twitter.com", "mobile.x.com"].includes(host)) {
    const id = /^\/(?:[\w]{1,15}|i\/web)\/status\/(\d{1,24})(?:\/(?:photo|video)\/\d+)?\/?$/.exec(
      path,
    )?.[1];
    if (id) return { platform: "X", id };
  }
  if (host === "instagram.com") {
    const id = /^\/(?:[\w.]+\/)?(?:p|reels?|tv)\/([\w-]{5,64})\/?$/.exec(path)?.[1];
    if (id) return { platform: "Instagram", id };
  }
  if (host === "tiktok.com" || host === "m.tiktok.com") {
    const id = /^\/@[\w.]+\/(?:video|photo)\/(\d{1,24})\/?$/.exec(path)?.[1];
    if (id) return { platform: "TikTok", id };
  }
  return null;
}
