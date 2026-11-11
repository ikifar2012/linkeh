const MAX_DIMENSION = 1800;
const MAX_INPUT_BYTES = 24 * 1024 * 1024;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

/** APNG declares its animation before the first image-data chunk. */
async function mayBeAnimatedPng(file: File): Promise<boolean> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.length < 8 || bytes.subarray(0, 8).join(",") !== "137,80,78,71,13,10,26,10")
    return true;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let inspectedChunks = 0;
  for (let offset = 8; offset + 12 <= bytes.length;) {
    if (++inspectedChunks > 2048) return true;
    const length = view.getUint32(offset);
    if (length > bytes.length - offset - 12) return true;
    const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8));
    if (type === "acTL") return true;
    if (type === "IDAT" || type === "IEND") return false;
    offset += length + 12;
  }
  return true;
}

/** Resize and strip metadata in the browser when supported; server validation remains authoritative. */
export async function optimizeImageForUpload(file: File): Promise<File> {
  if (file.size > MAX_INPUT_BYTES) throw new Error("Choose an image smaller than 24 MB.");
  // Canvas only draws one frame. Preserve formats that may be animated.
  if (["image/gif", "image/webp", "image/avif"].includes(file.type)) {
    if (file.size > MAX_UPLOAD_BYTES)
      throw new Error("GIF, WebP, and AVIF images must be 5 MB or smaller.");
    return file;
  }
  if (file.type === "image/png" && (await mayBeAnimatedPng(file))) {
    if (file.size > MAX_UPLOAD_BYTES)
      throw new Error("Animated or unsupported PNG images must be 5 MB or smaller.");
    return file;
  }
  if (!file.type.startsWith("image/")) return file;
  if (typeof createImageBitmap !== "function") return file;

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return file;
  }
  try {
    const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { alpha: true });
    if (!context) return file;
    context.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", 0.84),
    );
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.webp`, {
      type: "image/webp",
      lastModified: Date.now(),
    });
  } finally {
    bitmap.close();
  }
}
