import { Button as BaseButton } from "@base-ui/react/button";
import type { ComponentProps } from "react";

type Props = ComponentProps<typeof BaseButton> & { variant?: "primary" | "secondary" | "ghost" };

export function Button({ className = "", variant = "primary", ...props }: Props) {
  const variants = {
    primary:
      "bg-accent text-accent-contrast hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50",
    secondary:
      "border border-line bg-surface-raised text-ink hover:bg-line disabled:cursor-not-allowed disabled:opacity-50",
    ghost:
      "text-muted hover:bg-surface-raised hover:text-ink disabled:cursor-not-allowed disabled:opacity-50",
  };
  return (
    <BaseButton
      className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-[background-color,color,transform] duration-150 active:scale-[0.98] ${variants[variant]} ${className}`}
      {...props}
    />
  );
}
