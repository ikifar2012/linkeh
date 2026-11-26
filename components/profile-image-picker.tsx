"use client";

import { useEffect, useRef, useState } from "react";
import {
  ImageCropper,
  ImageCropperImage,
  ImageCropperSelection,
  ImageCropperViewport,
  ImageCropperZoom,
} from "@ui-sdk/react/image-cropper";
import ImageIcon from "lucide-react/icons/image";
import ImagePlus from "lucide-react/icons/image-plus";
import Monitor from "lucide-react/icons/monitor";
import RotateCcw from "lucide-react/icons/rotate-ccw";
import Smartphone from "lucide-react/icons/smartphone";
import Upload from "lucide-react/icons/upload";
import X from "lucide-react/icons/x";
import { PublicProfile } from "@/components/public-profile";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { ProfileDocument } from "@/lib/profile/schema";

const formats = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"];
const initialAdjustment = { position: { x: 50, y: 20 }, zoom: 1 };
type Adjustment = typeof initialAdjustment;
type Dimensions = { width: number; height: number };
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

// The public hero uses object-position and scales around the same point. Translate
// that presentation into image-pixel crop coordinates without modifying the image.
function cropFor(dimensions: Dimensions, ratio: number, adjustment: Adjustment) {
  const baseWidth = Math.min(dimensions.width, dimensions.height * ratio);
  const width = baseWidth / adjustment.zoom;
  const height = width / ratio;
  return {
    x: ((dimensions.width - width) * adjustment.position.x) / 100,
    y: ((dimensions.height - height) * adjustment.position.y) / 100,
    width,
    height,
  };
}

export function ProfileImagePicker({
  document,
  username,
  disabled,
  onUpload,
  onRemove,
  onPositionChange,
  onZoomChange,
}: {
  document: ProfileDocument;
  username: string;
  disabled: boolean;
  onUpload: (file: File) => Promise<string | null>;
  onRemove: () => void;
  onPositionChange: (position: { x: number; y: number }) => void;
  onZoomChange: (zoom: number) => void;
}) {
  const profile = document.profile;
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [dimensions, setDimensions] = useState<Dimensions | null>(null);
  const [device, setDevice] = useState<"phone" | "desktop">("phone");
  const [adjustment, setAdjustment] = useState<Adjustment>(initialAdjustment);
  const [resetKey, setResetKey] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const chooseRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function selectFile(next?: File) {
    if (!next || uploading) return;
    if (!formats.includes(next.type))
      return setError("Choose a JPG, PNG, WebP, AVIF, or GIF image.");
    if (next.size > 24 * 1024 * 1024) return setError("Choose an image smaller than 24 MB.");
    if (
      ["image/webp", "image/avif", "image/gif"].includes(next.type) &&
      next.size > 5 * 1024 * 1024
    )
      return setError("WebP, AVIF, and GIF images must be 5 MB or smaller.");
    setError("");
    setDimensions(null);
    setPreview("");
    setAdjustment(initialAdjustment);
    setFile(next);
  }

  const image = file ? preview : profile.avatar;
  const ratio = device === "phone" ? 1 : 1.4;
  const previewDocument = {
    ...document,
    profile: {
      ...profile,
      avatar: image || null,
      avatarPosition: adjustment.position,
      avatarZoom: adjustment.zoom,
    },
  };

  return (
    <div className="border-t border-line pt-5">
      <h3 className="text-sm font-medium">Profile image</h3>
      <p className="mt-1 text-xs leading-5 text-muted-foreground">
        Your image appears at the top of your page and creates its ambient background.
      </p>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (uploading) return;
          if (next) {
            setAdjustment({
              position: profile.avatarPosition ?? initialAdjustment.position,
              zoom: profile.avatarZoom ?? 1,
            });
            setDimensions(null);
            setDevice("phone");
          } else {
            setFile(null);
            setPreview("");
            setError("");
            setDragging(false);
          }
          setOpen(next);
        }}
      >
        <div className="mt-3 flex flex-wrap items-center gap-4 rounded-xl border border-line bg-canvas p-4">
          {profile.avatar ? (
            <img
              src={profile.avatar}
              alt="Current profile image"
              className="size-20 shrink-0 rounded-xl object-cover"
              style={{
                objectPosition: `${profile.avatarPosition?.x ?? 50}% ${profile.avatarPosition?.y ?? 20}%`,
              }}
            />
          ) : (
            <div className="grid size-20 shrink-0 place-items-center rounded-xl border border-dashed border-line text-muted-foreground">
              <ImageIcon size={24} aria-hidden="true" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">
              {profile.avatar ? "Make your page feel like you" : "Give your page a face"}
            </p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Choose a photo and see how it fits on every screen.
            </p>
            <DialogTrigger
              render={<Button variant="secondary" />}
              disabled={disabled}
              className="mt-3"
            >
              <ImagePlus size={16} aria-hidden="true" />
              {profile.avatar ? "Change or adjust image" : "Choose image"}
            </DialogTrigger>
          </div>
        </div>
        <DialogContent initialFocus={chooseRef} className="max-w-5xl">
          <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line p-5 sm:px-6">
            <div>
              <DialogTitle className="text-lg font-semibold tracking-tight">
                Your profile image
              </DialogTitle>
              <DialogDescription className="mt-1 text-sm leading-6 text-muted-foreground">
                Choose a photo, adjust its position, and preview your page.
              </DialogDescription>
            </div>
            <DialogClose
              render={<Button variant="ghost" className="size-11 p-0" />}
              disabled={uploading}
              aria-label="Close image picker"
            >
              <X size={18} />
            </DialogClose>
          </div>
          <div className="min-h-0 overflow-y-auto p-5 sm:p-6">
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="min-w-0 space-y-4">
                <div
                  className={`rounded-xl border ${dragging ? "border-ink ring-2 ring-ink/20" : "border-line"} bg-canvas p-4`}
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
                    if (event.dataTransfer.files.length !== 1)
                      return setError("Choose one image at a time.");
                    selectFile(event.dataTransfer.files[0]);
                  }}
                >
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium">Position your image</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Drag to reposition. Use the slider to zoom.
                      </p>
                    </div>
                    {image && (
                      <Button
                        variant="ghost"
                        className="min-h-10 px-3 text-xs"
                        disabled={uploading}
                        onClick={() => {
                          setAdjustment(initialAdjustment);
                          setResetKey((key) => key + 1);
                        }}
                      >
                        <RotateCcw size={14} /> Reset
                      </Button>
                    )}
                  </div>
                  {image && (
                    <img
                      key={image}
                      src={image}
                      alt=""
                      className="hidden"
                      onLoad={(event) =>
                        setDimensions({
                          width: event.currentTarget.naturalWidth,
                          height: event.currentTarget.naturalHeight,
                        })
                      }
                      onError={() => {
                        setDimensions(null);
                        setError("This image couldn’t be opened. Try another file.");
                      }}
                    />
                  )}
                  {image && dimensions ? (
                    <ImageCropper
                      key={`${image}-${device}-${resetKey}`}
                      aria-label="Position profile image"
                      src={image}
                      mode="frame"
                      aspectRatio={ratio}
                      maxZoom={3}
                      defaultCrop={cropFor(dimensions, ratio, adjustment)}
                      onCropChange={(crop) => {
                        const baseWidth = Math.min(dimensions.width, dimensions.height * ratio);
                        setAdjustment((current) => ({
                          position: {
                            x:
                              dimensions.width - crop.width > 0.01
                                ? clamp((crop.x / (dimensions.width - crop.width)) * 100, 0, 100)
                                : current.position.x,
                            y:
                              dimensions.height - crop.height > 0.01
                                ? clamp((crop.y / (dimensions.height - crop.height)) * 100, 0, 100)
                                : current.position.y,
                          },
                          zoom: clamp(baseWidth / crop.width, 1, 3),
                        }));
                      }}
                    >
                      <ImageCropperViewport
                        className="w-full overflow-hidden rounded-lg bg-neutral-950"
                        style={{ aspectRatio: ratio }}
                      >
                        <ImageCropperImage alt="Photo being positioned" />
                        <ImageCropperSelection aria-label="Move image crop" />
                      </ImageCropperViewport>
                      <label className="grid gap-2 text-sm font-medium">
                        Zoom
                        <ImageCropperZoom
                          aria-label="Zoom image"
                          className="min-h-11 w-full accent-current"
                        />
                      </label>
                    </ImageCropper>
                  ) : (
                    <div className="grid min-h-48 place-items-center rounded-lg border border-dashed border-line px-4 text-center text-sm text-muted-foreground">
                      <div>
                        <Upload className="mx-auto mb-2" size={24} />
                        {dragging
                          ? "Drop your image here"
                          : image
                            ? "Loading image…"
                            : "Drop an image here or choose a file"}
                      </div>
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    ref={chooseRef}
                    variant="secondary"
                    disabled={uploading}
                    onClick={() => inputRef.current?.click()}
                  >
                    <Upload size={15} />
                    {image ? "Choose another image" : "Choose image"}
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
                    <span
                      className="min-w-0 flex-1 truncate text-xs text-muted-foreground"
                      title={file.name}
                    >
                      {file.name}
                      {dimensions && ` · ${dimensions.width} × ${dimensions.height}`}
                    </span>
                  )}
                </div>
                <p className="text-xs leading-5 text-muted-foreground">
                  JPG or PNG up to 24 MB; WebP, AVIF, and GIF up to 5 MB. Large JPG and PNG images
                  are optimized where supported.
                </p>
                {error && (
                  <p role="alert" className="text-sm text-danger">
                    {error}
                  </p>
                )}
                {uploading && (
                  <p role="status" className="text-sm text-muted-foreground">
                    Uploading image… Keep this window open.
                  </p>
                )}
              </div>
              <div className="min-w-0 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium">Page preview</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Your actual page, with this image applied.
                    </p>
                  </div>
                  <div
                    className="flex rounded-lg border border-line bg-canvas p-1"
                    aria-label="Preview size"
                  >
                    <Button
                      variant={device === "phone" ? "secondary" : "ghost"}
                      className="min-h-10 px-3 text-xs"
                      aria-pressed={device === "phone"}
                      onClick={() => setDevice("phone")}
                    >
                      <Smartphone size={15} /> Phone
                    </Button>
                    <Button
                      variant={device === "desktop" ? "secondary" : "ghost"}
                      className="min-h-10 px-3 text-xs"
                      aria-pressed={device === "desktop"}
                      onClick={() => setDevice("desktop")}
                    >
                      <Monitor size={15} /> Desktop
                    </Button>
                  </div>
                </div>
                <div className="max-h-[500px] overflow-auto rounded-xl border border-line bg-canvas">
                  <div
                    className={device === "phone" ? "mx-auto w-full max-w-[390px]" : "w-[640px]"}
                  >
                    <PublicProfile
                      profile={{
                        username,
                        document: previewDocument,
                        publishedAt: null,
                        analyticsEnabled: false,
                      }}
                      marketingHref="#"
                      preview
                    />
                  </div>
                </div>
                {device === "desktop" && (
                  <p className="text-xs text-muted-foreground">
                    Scroll sideways to see the full desktop preview on a smaller screen.
                  </p>
                )}
              </div>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-line p-4 sm:px-6">
            {profile.avatar ? (
              <Button
                variant="ghost"
                disabled={uploading || disabled}
                className="text-danger"
                onClick={() => {
                  setOpen(false);
                  setFile(null);
                  setPreview("");
                  setError("");
                  onRemove();
                }}
              >
                Remove image
              </Button>
            ) : (
              <span className="text-xs text-muted-foreground">Applied to your draft</span>
            )}
            <div className="flex gap-2">
              <DialogClose render={<Button variant="secondary" disabled={uploading} />}>
                Cancel
              </DialogClose>
              <Button
                disabled={!image || !dimensions || uploading || disabled}
                onClick={async () => {
                  setUploading(true);
                  setError("");
                  try {
                    if (file && !(await onUpload(file))) {
                      setError("Couldn’t upload this image. Retry or choose another file.");
                      return;
                    }
                    onPositionChange(adjustment.position);
                    onZoomChange(adjustment.zoom);
                    setOpen(false);
                    setFile(null);
                    setPreview("");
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
        </DialogContent>
      </Dialog>
    </div>
  );
}
