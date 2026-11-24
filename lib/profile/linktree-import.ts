import { profileBlockSchema, type ProfileBlock } from "./schema";
import { webLinkSchema } from "./url";
import { SOCIAL_PLATFORMS } from "./social-platforms";
import { socialPlatformForLink } from "./link-icons";

export type LinktreeImport = {
  sourceUrl: string;
  displayName: string;
  bio: string;
  avatar: string | null;
  blocks: ProfileBlock[];
  skipped: number;
};

/** Only public Linktree profile addresses can become fetch targets. */
export function normalizeLinktreeAddress(input: string): string {
  let value = input.trim();
  if (/^@?[a-z\d_.-]{1,80}$/i.test(value)) value = `https://linktr.ee/${value.replace(/^@/, "")}`;
  if (/^(www\.)?linktr\.ee\//i.test(value)) value = `https://${value}`;
  const address = webLinkSchema.safeParse(value);
  if (!address.success) throw new Error("Enter a public Linktree profile URL.");
  let url: URL;
  try {
    url = new URL(address.data);
  } catch {
    throw new Error("Enter a Linktree URL, such as https://linktr.ee/yourname.");
  }
  if (
    url.protocol !== "https:" ||
    !["linktr.ee", "www.linktr.ee"].includes(url.hostname) ||
    url.port ||
    url.username ||
    url.password ||
    !/^\/[a-z\d_.-]{1,80}\/?$/i.test(url.pathname)
  )
    throw new Error("Use a public profile on linktr.ee, such as https://linktr.ee/yourname.");
  return `https://linktr.ee${url.pathname.replace(/\/$/, "")}`;
}

type RecordValue = Record<string, unknown>;
const record = (value: unknown): RecordValue =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as RecordValue) : {};
const text = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";
const list = (value: unknown) => (Array.isArray(value) ? value : []);
function safeHttp(value: unknown, httpsOnly = false): string | null {
  const parsed = webLinkSchema.safeParse(value);
  if (!parsed.success) return null;
  try {
    const url = new URL(parsed.data);
    return (httpsOnly ? url.protocol === "https:" : ["http:", "https:"].includes(url.protocol))
      ? url.href
      : null;
  } catch {
    return null;
  }
}

function scheduledTime(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value))
    return value < 100_000_000_000 ? value * 1000 : value;
  return typeof value === "string" ? Date.parse(value) : Number.NaN;
}

/** Parse published profile data only; never execute remote markup or scripts. */
export function parseLinktreePage(
  html: string,
  sourceUrl: string,
  now = Date.now(),
): LinktreeImport {
  const match = /<script\b[^>]*\bid=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script\s*>/i.exec(html);
  if (!match)
    throw new Error(
      "Linktree didn’t provide readable profile data. Check that the page is public and try again.",
    );
  let root: RecordValue;
  try {
    root = record(JSON.parse(match[1]));
  } catch {
    throw new Error("This Linktree page could not be read. Please try again later.");
  }
  const props = record(record(root.props).pageProps);
  const account = record(props.account);
  if (!Object.keys(account).length || account.isActive === false || account.deleted === true)
    throw new Error("That Linktree profile could not be found.");
  if (props.hasPagePassword === true || (props.pageLockType && props.hasUnlockedProfile !== true))
    throw new Error(
      "This Linktree is protected. Import a public profile without a password or access gate.",
    );
  const blocks: ProfileBlock[] = [];
  const seen = new Set<string>();
  let skipped = 0;
  const append = (value: unknown) => {
    if (blocks.length >= 50) {
      skipped++;
      return;
    }
    const parsed = profileBlockSchema.safeParse(value);
    if (parsed.success) blocks.push(parsed.data);
    else skipped++;
  };
  const id = () => `block_${crypto.randomUUID().replaceAll("-", "")}`;
  const supported = new Set<string>(SOCIAL_PLATFORMS);
  const socialItems: Array<{ platform: string; url: string }> = [];
  for (const entry of Array.isArray(props.socialLinks)
    ? props.socialLinks
    : list(account.socialLinks)) {
    const item = record(entry);
    const url = safeHttp(item.url);
    if (!url || item.isEnabled === false || seen.has(url)) continue;
    seen.add(url);
    const platform = text(item.type, 40)
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
    socialItems.push({
      platform: supported.has(platform) ? platform : (socialPlatformForLink(url) ?? "other"),
      url,
    });
  }
  for (let index = 0; index < socialItems.length; index += 20)
    append({
      id: id(),
      type: "socials",
      enabled: true,
      style: {},
      data: { items: socialItems.slice(index, index + 20) },
    });
  const visit = (entries: unknown[], depth = 0) => {
    if (depth > 4) {
      skipped += entries.length;
      return;
    }
    for (const entry of entries) {
      const item = record(entry);
      const modifiers = record(item.modifiers);
      const gate = record(record(item.rules).gate);
      const start = item.scheduleStart ?? modifiers.scheduleStart;
      const end = item.scheduleEnd ?? modifiers.scheduleEnd;
      if (
        Boolean(item.locked) ||
        item.isActive === false ||
        item.isEnabled === false ||
        item.isArchived === true ||
        list(gate.activeOrder).length ||
        scheduledTime(start) > now ||
        scheduledTime(end) < now
      ) {
        skipped++;
        continue;
      }
      if (item.type === "GROUP") {
        const heading = text(item.title, 120);
        if (heading)
          append({
            id: id(),
            type: "heading",
            enabled: true,
            style: {},
            data: { text: heading, level: 2 },
          });
        visit(list(item.children), depth + 1);
        continue;
      }
      const url = safeHttp(item.url);
      if (!url) {
        skipped++;
        continue;
      }
      if (seen.has(url)) continue;
      seen.add(url);
      append({
        id: id(),
        type: "link",
        enabled: true,
        style: {},
        data: { title: text(item.title, 120) || new URL(url).hostname, url },
      });
    }
  };
  visit([
    ...list(props.pinnedLinks),
    ...(Array.isArray(props.links) ? props.links : list(account.links)),
  ]);
  if (!blocks.some((block) => block.type === "link" || block.type === "socials"))
    throw new Error(
      "No public links were found on that page. Linktree apps without a website address can’t be imported.",
    );
  return {
    sourceUrl,
    displayName:
      text(props.pageTitle, 80) || text(account.pageTitle, 80) || text(props.username, 80),
    bio: text(props.description, 500) || text(account.description, 500),
    avatar: safeHttp(account.profilePictureUrl, true),
    blocks,
    skipped,
  };
}
