"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { squareCropPlacement } from "@/lib/client/image-crop";

const formats = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"];

export function FaviconPicker({
  favicon,
  avatar,
  disabled,
  onUpload,
  onRemove,
}: {
  favicon: string | null;
  avatar: string | null;
  disabled: boolean;
  onUpload: (file: File) => Promise<string | null>;
  onRemove: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(null);
  const [position, setPosition] = useState({ x: 50, y: 50 });
  const [zoom, setZoom] = useState(1);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const imageRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (!file) {
      setPreview("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function chooseFile(next?: File) {
    setFile(null);
    setLoaded(false);
    setDimensions(null);
    setError("");
    if (!next) return;
    if (!formats.includes(next.type) || next.size > 24 * 1024 * 1024 || next.size === 0) {
      setError("Choose a JPG, PNG, WebP, AVIF, or GIF image under 24 MB.");
      return;
    }
    setPosition({ x: 50, y: 50 });
    setZoom(1);
    setFile(next);
  }

  async function apply() {
    const image = imageRef.current;
    if (!image || !loaded) return;
    setUploading(true);
    setError("");
    try {
      const size = 512;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Image cropping is not supported in this browser.");
      const crop = squareCropPlacement(
        image.naturalWidth,
        image.naturalHeight,
        size,
        position,
        zoom,
      );
      context.drawImage(image, crop.x, crop.y, crop.width, crop.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("Could not crop this image. Try another file.");
      const result = await onUpload(new File([blob], "favicon.png", { type: "image/png" }));
      if (!result) throw new Error("Could not upload the favicon. Try again.");
      setFile(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create the favicon.");
    } finally {
      setUploading(false);
    }
  }

  const currentIcon = favicon ?? avatar;
  const previewCrop = dimensions
    ? squareCropPlacement(dimensions.width, dimensions.height, 128, position, zoom)
    : null;
  return (
    <section className="border-t border-line pt-5" aria-labelledby="favicon-heading">
      <h3 id="favicon-heading" className="text-sm font-medium">
        Browser icon
      </h3>
      <p className="mt-1 text-xs leading-5 text-muted-foreground">
        Your favicon appears in browser tabs. Without a custom icon, your profile image is used.
      </p>
      <div className="mt-4 flex items-center gap-4">
        {currentIcon ? (
          <img
            src={currentIcon}
            alt="Current browser icon"
            className="size-12 shrink-0 rounded-lg border border-line object-cover"
          />
        ) : (
          <div className="grid size-12 shrink-0 place-items-center rounded-lg border border-line text-xs text-muted-foreground">
            Icon
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-line bg-surface px-3 text-sm font-medium hover:bg-surface-raised has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50">
            {favicon ? "Change icon" : "Choose icon"}
            <input
              type="file"
              accept={formats.join(",")}
              className="sr-only"
              disabled={disabled || uploading}
              onChange={(event) => {
                chooseFile(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
          </label>
          {favicon && (
            <Button variant="destructive-ghost" disabled={disabled || uploading} onClick={onRemove}>
              Use profile image instead
            </Button>
          )}
        </div>
      </div>
      {preview && (
        <div className="mt-4 grid gap-4 rounded-xl border border-line bg-canvas p-4 sm:grid-cols-[128px_1fr]">
          <div className="relative size-32 overflow-hidden rounded-lg bg-surface-raised">
            <img
              ref={imageRef}
              src={preview}
              alt="Browser icon crop preview"
              className="absolute max-w-none"
              style={{
                left: previewCrop?.x ?? 0,
                top: previewCrop?.y ?? 0,
                width: previewCrop?.width ?? 128,
                height: previewCrop?.height ?? 128,
                visibility: previewCrop ? "visible" : "hidden",
              }}
              onLoad={(event) => {
                setDimensions({
                  width: event.currentTarget.naturalWidth,
                  height: event.currentTarget.naturalHeight,
                });
                setLoaded(true);
              }}
              onError={() => {
                setLoaded(false);
                setError("This image couldn’t be opened. Choose another file.");
              }}
            />
          </div>
          <div className="grid content-start gap-3">
            {(["x", "y"] as const).map((axis) => {
              const label = axis === "x" ? "Horizontal position" : "Vertical position";
              return (
                <div key={axis} className="grid gap-1 text-xs text-muted-foreground">
                  <span>{label}</span>
                  <Slider
                    label={label}
                    value={position[axis]}
                    disabled={disabled || uploading}
                    onValueChange={(value) =>
                      setPosition((current) => ({ ...current, [axis]: value }))
                    }
                  />
                </div>
              );
            })}
            <div className="grid gap-1 text-xs text-muted-foreground">
              <span>Zoom</span>
              <Slider
                label="Zoom"
                min={1}
                max={3}
                step={0.05}
                value={zoom}
                disabled={disabled || uploading}
                onValueChange={setZoom}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Animated images are saved as a still icon.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button disabled={!loaded || disabled || uploading} onClick={apply}>
                {uploading ? "Uploading…" : "Use cropped icon"}
              </Button>
              <Button
                variant="secondary"
                disabled={uploading}
                onClick={() => {
                  setFile(null);
                  setError("");
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
