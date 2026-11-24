"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import type { ComponentProps } from "react";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;
export const DialogTitle = DialogPrimitive.Title;
export const DialogDescription = DialogPrimitive.Description;

export function DialogContent({
  className = "",
  variant = "modal",
  ...props
}: Omit<ComponentProps<typeof DialogPrimitive.Popup>, "className"> & {
  className?: string;
  variant?: "modal" | "fullscreen";
}) {
  const fullscreen = variant === "fullscreen";
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Backdrop
        data-slot="dialog-overlay"
        className={`fixed inset-0 ${fullscreen ? "z-40 bg-black/70" : "z-50 bg-black/75"}`}
      />
      <DialogPrimitive.Popup
        data-slot="dialog-content"
        className={`${fullscreen ? "fixed inset-0 z-50 flex h-[100dvh] flex-col bg-surface text-ink outline-none" : "fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100%_-_2rem)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-line bg-surface text-ink shadow-2xl outline-none"} ${className}`}
        {...props}
      />
    </DialogPrimitive.Portal>
  );
}
