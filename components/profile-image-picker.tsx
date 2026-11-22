"use client";

import { useEffect, useRef, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { ImagePlus, Upload, X, ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProfileHero } from "@/components/profile-hero";
import type { ProfileDocument } from "@/lib/profile/schema";

const formats = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"];

export function ProfileImagePicker({
  profile,
  theme,
  disabled,
  onUpload,
  onRemove,
  onPositionChange,
  onZoomChange,
}: {
  profile: ProfileDocument["profile"];
  theme: ProfileDocument["theme"];
  disabled: boolean;
  onUpload: (file: File) => Promise<string | null>;
  onRemove: () => void;
  onPositionChange: (position: { x: number; y: number }) => void;
  onZoomChange: (zoom: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [dimensions, setDimensions] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const chooseRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!file) {
      setPreview("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function selectFile(next?: File) {
    if (!next || uploading) return;
    setFile(null);
    setLoaded(false);
    setDimensions("");
    if (!formats.includes(next.type)) {
      setError("Choose a JPG, PNG, WebP, AVIF, or GIF image.");
      return;
    }
    if (next.size > 24 * 1024 * 1024) {
      setError("Choose an image smaller than 24 MB.");
      return;
    }
    if (
      ["image/webp", "image/avif", "image/gif"].includes(next.type) &&
      next.size > 5 * 1024 * 1024
    ) {
      setError("WebP, AVIF, and GIF images must be 5 MB or smaller.");
      return;
    }
    setError("");
    setLoaded(false);
    setDimensions("");
    setFile(next);
  }

  const image = preview || profile.avatar;
  return (
    <div className="border-t border-line pt-5">
      <div className="mb-3">
        <h3 className="text-sm font-medium">Profile image</h3>
        <p className="mt-1 text-xs leading-5 text-muted">
          Sets your hero image and the blurred background behind your links.
        </p>
      </div>
      <Dialog.Root
        open={open}
        onOpenChange={(next) => {
          if (uploading) return;
          setOpen(next);
          if (!next) {
            setFile(null);
            setError("");
            setDragging(false);
          }
        }}
      >
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-line bg-canvas p-4">
          {profile.avatar ? (
            <img
              src={profile.avatar}
              alt="Current profile image"
              className="size-20 shrink-0 rounded-xl object-cover"
            />
          ) : (
            <div className="grid size-20 shrink-0 place-items-center rounded-xl border border-dashed border-line text-muted">
              <ImageIcon size={24} aria-hidden="true" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">
              {profile.avatar ? "Make your page feel like you" : "Give your page a face"}
            </p>
            <p className="mt-1 text-xs leading-5 text-muted">
              A clear, high-resolution photo works best.
            </p>
            <Dialog.Trigger
              disabled={disabled}
              className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm font-medium hover:bg-surface-raised disabled:opacity-50"
            >
              <ImagePlus size={16} aria-hidden="true" />
              {profile.avatar ? "Change image" : "Choose image"}
            </Dialog.Trigger>
          </div>
        </div>
        {profile.avatar && (
          <div className="mt-4 grid gap-3">
            <p className="text-sm font-medium">Adjust image crop</p>
            <p className="text-xs leading-5 text-muted">
              Move the image within the hero. The page preview updates as you adjust it.
            </p>
            {(["x", "y"] as const).map((axis) => (
              <label key={axis} className="grid gap-1 text-xs text-muted">
                {axis === "x" ? "Horizontal position" : "Vertical position"}
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={profile.avatarPosition?.[axis] ?? (axis === "x" ? 50 : 20)}
                  disabled={disabled}
                  onChange={(event) =>
                    onPositionChange({
                      x: profile.avatarPosition?.x ?? 50,
                      y: profile.avatarPosition?.y ?? 20,
                      [axis]: Number(event.target.value),
                    })
                  }
                  className="w-full accent-accent"
                />
              </label>
            ))}
            <label className="grid gap-1 text-xs text-muted">
              Zoom
              <input
                type="range"
                min={1}
                max={3}
                step={0.05}
                value={profile.avatarZoom ?? 1}
                disabled={disabled}
                onChange={(event) => onZoomChange(Number(event.target.value))}
                className="w-full accent-accent"
              />
            </label>
          </div>
        )}
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/75" />
          <Dialog.Popup
            initialFocus={chooseRef}
            className="fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100%_-_2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-line bg-surface text-ink shadow-2xl outline-none"
          >
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line p-5 sm:px-6">
              <div>
                <Dialog.Title className="text-lg font-semibold tracking-tight">
                  Choose your profile image
                </Dialog.Title>
                <Dialog.Description className="mt-1 text-sm leading-6 text-muted">
                  Preview how your photo shapes your page before applying it.
                </Dialog.Description>
              </div>
              <Dialog.Close
                disabled={uploading}
                aria-label="Close image picker"
                className="grid size-10 shrink-0 place-items-center rounded-lg text-muted hover:bg-surface-raised disabled:opacity-50"
              >
                <X size={18} />
              </Dialog.Close>
            </div>
            <div className="min-h-0 overflow-y-auto p-5 sm:p-6">
              <div
                className={`relative overflow-hidden rounded-xl border ${dragging ? "border-ink ring-2 ring-ink/20" : "border-line"}`}
                onDragOver={(event) => {
                  event.preventDefault();
                  if (!uploading) setDragging(true);
                }}
                onDragLeave={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget as Node | null))
                    setDragging(false);
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragging(false);
                  if (event.dataTransfer.files.length !== 1) {
                    setError("Choose one image at a time.");
                    return;
                  }
                  selectFile(event.dataTransfer.files[0]);
                }}
                style={{ background: theme.background, color: theme.foreground }}
              >
                {image ? (
                  <>
                    <img
                      src={image}
                      alt=""
                      className="absolute inset-0 size-full scale-110 object-cover opacity-30 blur-2xl"
                    />
                    <ProfileHero compact profile={{ ...profile, avatar: image }} theme={theme} />
                  </>
                ) : (
                  <div className="flex min-h-56 flex-col items-center justify-center gap-3 px-5 text-center text-muted">
                    <Upload size={28} aria-hidden="true" />
                    <p className="text-sm">Drop an image here or choose a file below.</p>
                  </div>
                )}
                {dragging && (
                  <div className="pointer-events-none absolute inset-0 grid place-items-center bg-canvas/85 text-sm font-medium text-ink">
                    Drop to preview image
                  </div>
                )}
              </div>
              {preview && (
                <img
                  src={preview}
                  alt=""
                  className="hidden"
                  onLoad={(event) => {
                    setLoaded(true);
                    setDimensions(
                      `${event.currentTarget.naturalWidth} × ${event.currentTarget.naturalHeight}`,
                    );
                  }}
                  onError={() => {
                    setLoaded(false);
                    setError("This image couldn’t be opened. Try another file.");
                  }}
                />
              )}
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <Button
                  ref={chooseRef}
                  variant="secondary"
                  disabled={uploading}
                  onClick={() => inputRef.current?.click()}
                >
                  <Upload size={15} aria-hidden="true" />
                  {file ? "Choose another" : "Choose file"}
                </Button>
                <input
                  ref={inputRef}
                  type="file"
                  accept={formats.join(",")}
                  aria-label="Choose profile image file"
                  className="sr-only"
                  tabIndex={-1}
                  disabled={uploading}
                  onChange={(event) => {
                    selectFile(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
                {file && (
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm" title={file.name}>
                      {file.name}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {dimensions && `${dimensions} · `}
                      {(file.size / 1024 / 1024).toFixed(1)} MB
                    </p>
                  </div>
                )}
              </div>
              <p className="mt-3 text-xs leading-5 text-muted">
                JPG or PNG up to 24 MB; WebP, AVIF, and GIF up to 5 MB. Large JPG and PNG images are
                optimized where supported.
              </p>
              {error && (
                <p role="alert" className="mt-3 text-sm text-danger">
                  {error}
                </p>
              )}
              {uploading && (
                <p role="status" className="mt-3 text-sm text-muted">
                  Uploading image… Keep this window open.
                </p>
              )}
            </div>
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-line p-4 sm:px-6">
              {profile.avatar ? (
                <button
                  type="button"
                  disabled={uploading || disabled}
                  className="min-h-11 px-2 text-sm text-danger disabled:opacity-50"
                  onClick={() => {
                    setOpen(false);
                    setFile(null);
                    setError("");
                    onRemove();
                  }}
                >
                  Remove image
                </button>
              ) : (
                <span className="text-xs text-muted">Applied to your draft</span>
              )}
              <div className="flex gap-2">
                <Dialog.Close render={<Button variant="secondary" disabled={uploading} />}>
                  Cancel
                </Dialog.Close>
                <Button
                  disabled={!file || !loaded || uploading || disabled}
                  onClick={async () => {
                    if (!file) return;
                    setUploading(true);
                    setError("");
                    try {
                      const result = await onUpload(file);
                      if (!result) {
                        setError("Couldn’t upload this image. Retry or choose another file.");
                        return;
                      }
                      setOpen(false);
                      setFile(null);
                    } catch {
                      setError("Couldn’t upload this image. Please try again.");
                    } finally {
                      setUploading(false);
                    }
                  }}
                >
                  {uploading ? "Uploading…" : "Use image"}
                </Button>
              </div>
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
