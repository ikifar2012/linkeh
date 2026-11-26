import { and, eq, lt, notExists, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { accountDeletions, assetUploadLimits, users } from "@/db/schema";
import { env } from "cloudflare:workers";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const UPLOAD_WINDOW_MS = 5 * 60 * 1000;
const UPLOAD_LIMIT_PER_WINDOW = 6;
const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"]);
const extensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/gif": "gif",
};

function matchesSignature(type: string, bytes: Uint8Array): boolean {
  if (type === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (type === "image/png") return bytes.subarray(0, 8).join(",") === "137,80,78,71,13,10,26,10";
  if (type === "image/webp")
    return (
      String.fromCharCode(...bytes.subarray(0, 4)) === "RIFF" &&
      String.fromCharCode(...bytes.subarray(8, 12)) === "WEBP"
    );
  if (type === "image/gif")
    return ["GIF87a", "GIF89a"].includes(String.fromCharCode(...bytes.subarray(0, 6)));
  if (type === "image/avif") {
    if (bytes.length < 16 || String.fromCharCode(...bytes.subarray(4, 8)) !== "ftyp") return false;
    const boxSize = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(0);
    if (boxSize < 16 || boxSize > bytes.length || (boxSize - 16) % 4 !== 0) return false;
    const isAvifBrand = (offset: number) =>
      bytes[offset] === 0x61 &&
      bytes[offset + 1] === 0x76 &&
      bytes[offset + 2] === 0x69 &&
      (bytes[offset + 3] === 0x66 || bytes[offset + 3] === 0x73);
    if (isAvifBrand(8)) return true;
    for (let offset = 16; offset < boxSize; offset += 4) {
      if (isAvifBrand(offset)) return true;
    }
    return false;
  }
  return false;
}

export class UploadRateLimitError extends Error {
  constructor(readonly retryAfterSeconds: number) {
    super("Too many image uploads. Wait a few minutes and try again.");
  }
}

export async function reserveUploadAllowance(userId: string): Promise<void> {
  const now = Date.now();
  const windowStart = Math.floor(now / UPLOAD_WINDOW_MS) * UPLOAD_WINDOW_MS;
  const rows = await drizzle(env.DB)
    .insert(assetUploadLimits)
    .values({ userId, windowStart, uploadCount: 1 })
    .onConflictDoUpdate({
      target: assetUploadLimits.userId,
      set: {
        windowStart,
        uploadCount: sql`CASE WHEN ${assetUploadLimits.windowStart} < excluded.window_start THEN 1 ELSE ${assetUploadLimits.uploadCount} + 1 END`,
      },
      setWhere: or(
        lt(assetUploadLimits.windowStart, windowStart),
        and(
          eq(assetUploadLimits.windowStart, windowStart),
          lt(assetUploadLimits.uploadCount, UPLOAD_LIMIT_PER_WINDOW),
        ),
      ),
    })
    .returning({ count: assetUploadLimits.uploadCount });
  if (!rows.length)
    throw new UploadRateLimitError(
      Math.max(1, Math.ceil((windowStart + UPLOAD_WINDOW_MS - now) / 1000)),
    );
}

async function accountAcceptsUploads(userId: string): Promise<boolean> {
  const db = drizzle(env.DB);
  const [row] = await db
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        eq(users.id, userId),
        notExists(
          db
            .select({ userId: accountDeletions.userId })
            .from(accountDeletions)
            .where(eq(accountDeletions.userId, userId)),
        ),
      ),
    )
    .limit(1);
  return Boolean(row);
}

export async function storeProfileImage(file: File, userId: string): Promise<{ url: string }> {
  if (!(await accountAcceptsUploads(userId)))
    throw new Error("Image uploads are unavailable while account deletion is in progress.");
  if (!allowedTypes.has(file.type))
    throw new Error("Choose a JPEG, PNG, WebP, AVIF, or GIF image.");
  if (file.size <= 0 || file.size > MAX_IMAGE_BYTES)
    throw new Error("Images must be 5 MB or smaller.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!matchesSignature(file.type, bytes))
    throw new Error("The image contents do not match the selected file type.");
  const key = `profiles/${crypto.randomUUID()}.${extensions[file.type]}`;
  await env.MEDIA.put(key, bytes, {
    httpMetadata: {
      contentType: file.type,
      cacheControl: "public, max-age=3600",
      contentDisposition: "inline",
    },
    customMetadata: { owner: userId },
  });
  // An upload may have started before deletion was requested. Never leave it behind.
  try {
    if (!(await accountAcceptsUploads(userId))) throw new Error("Account deletion is in progress.");
  } catch (error) {
    await env.MEDIA.delete(key);
    throw error;
  }
  const mediaOrigin = (env as unknown as { MEDIA_BASE_URL?: string }).MEDIA_BASE_URL?.replace(
    /\/$/,
    "",
  );
  return { url: mediaOrigin ? `${mediaOrigin}/${key}` : `/api/media/${key}` };
}

export function isSafeAssetKey(key: string): boolean {
  return /^profiles\/[0-9a-f-]{36}\.(?:jpg|png|webp|avif|gif)$/i.test(key);
}
