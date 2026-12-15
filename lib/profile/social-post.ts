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
    const id = /^\/(?:\w{1,15}|i\/web)\/status\/(\d{1,24})(?:\/(?:photo|video)\/\d+)?\/?$/.exec(
      path,
    )?.[1];
    if (id) return { platform: "X", id };
  }
  if (host === "instagram.com" && !path.startsWith("/share/")) {
    const id = /^\/(?:[\w.]+\/)?(?:p|reels?|tv)\/([\w-]{5,64})\/?$/.exec(path)?.[1];
    if (id) return { platform: "Instagram", id };
  }
  if (host === "tiktok.com" || host === "m.tiktok.com") {
    const id = /^\/@[\w.]+\/(?:video|photo)\/(\d{1,24})\/?$/.exec(path)?.[1];
    if (id) return { platform: "TikTok", id };
  }
  return null;
}

// Only send a recognized post path to Linkeh. Strip private share parameters.
export function postPath(input: string) {
  try {
    const url = new URL(input.trim());
    if (url.protocol !== "https:" || url.port || url.username || url.password) return null;
    if (socialPost(url.href) || shortPostPlatform(url)) return url.origin + url.pathname;
  } catch {
    /* Incomplete or unrelated clipboard content. */
  }
  return null;
}

export function shortPostPlatform(url: URL) {
  if (url.protocol !== "https:" || url.port || url.username || url.password) return null;
  if (
    ["vm.tiktok.com", "vt.tiktok.com"].includes(url.hostname) &&
    /^\/[\w-]{4,64}\/?$/.test(url.pathname)
  )
    return "TikTok";
  if (
    ["www.tiktok.com", "tiktok.com"].includes(url.hostname) &&
    /^\/t\/[\w-]{4,64}\/?$/.test(url.pathname)
  )
    return "TikTok";
  if (
    ["www.instagram.com", "instagram.com"].includes(url.hostname) &&
    /^\/share\/(?:reel\/|p\/)?[\w-]{4,64}\/?$/.test(url.pathname)
  )
    return "Instagram";
  return null;
}

// A share marker is a hint, never proof of engagement. Keep at most one
// recognized parameter. Never forward a visitor's query to a redirect target.
export function sharedPost(input: string) {
  const path = postPath(input);
  if (!path || input.length > 2048) return null;
  const url = new URL(input);
  const short = shortPostPlatform(url);
  if (short) return { platform: short, path, share: path };
  const post = socialPost(path);
  if (!post) return null;
  const token = /^[A-Za-z0-9_-]{6,256}={0,2}$/;
  const markers: [string, RegExp][] =
    post.platform === "X"
      ? [
          ["s", /^[1-9]\d{0,2}$/],
          ["t", token],
        ]
      : post.platform === "Instagram"
        ? [
            ["igsh", token],
            ["igshid", token],
            ["utm_source", /^(?:ig_web_copy_link|ig_web_button_share_sheet)$/],
          ]
        : [
            ["_r", /^1$/],
            ["is_from_webapp", /^1$/],
            ["tt_from", /^copy$/],
            ["_t", token],
            ["share_link_id", token],
          ];
  for (const [key, format] of markers) {
    const value = url.searchParams.get(key);
    if (value && format.test(value)) {
      return { ...post, path, share: path + "?" + new URLSearchParams([[key, value]]).toString() };
    }
  }
  return { ...post, path, share: null };
}
