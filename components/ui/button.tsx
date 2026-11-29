import { Button as BaseButton } from "@base-ui/react/button";
import type { ComponentProps } from "react";

type Props = Omit<ComponentProps<typeof BaseButton>, "className"> & {
  className?: string;
  variant?: "primary" | "secondary" | "ghost" | "destructive" | "destructive-ghost";
};

export function buttonVariants(variant: NonNullable<Props["variant"]> = "primary", className = "") {
  const variants = {
    primary:
      "bg-accent text-accent-contrast hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50",
    secondary:
      "border border-line bg-surface-raised text-ink hover:bg-line disabled:cursor-not-allowed disabled:opacity-50",
    ghost:
      "text-muted-foreground hover:bg-surface-raised hover:text-ink disabled:cursor-not-allowed disabled:opacity-50",
    destructive:
      "bg-danger text-black hover:bg-danger/85 disabled:cursor-not-allowed disabled:opacity-50",
    "destructive-ghost":
      "text-danger hover:bg-danger/10 hover:text-danger disabled:cursor-not-allowed disabled:opacity-50",
  };
  return `inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-[background-color,color,transform] duration-150 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 ${variants[variant]} ${className}`;
}

export function Button({ className = "", variant = "primary", ...props }: Props) {
  return <BaseButton className={buttonVariants(variant, className)} {...props} />;
}
