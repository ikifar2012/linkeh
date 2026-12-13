"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Route error boundary caught an error", error);
  }, [error]);

  return (
    <main className="auth-screen flex min-h-[100svh] flex-col items-center justify-center px-6 py-16 text-center text-ink">
      <span className="text-2xl font-semibold tracking-[-.06em]">linkeh.</span>
      <h1 className="mt-14 max-w-lg text-balance text-4xl font-semibold tracking-[-.05em] sm:text-5xl">
        Something didn’t load.
      </h1>
      <p className="mt-5 max-w-sm text-pretty text-sm leading-6 text-muted-foreground sm:text-base">
        Please try again. If you were editing, check your saved draft after returning.
      </p>
      <Button
        type="button"
        onClick={reset}
        className="mt-8 inline-flex min-h-11 items-center rounded-full bg-ink px-6 py-3 text-sm font-medium text-canvas transition-colors hover:bg-accent-hover"
      >
        Try again
      </Button>
    </main>
  );
}
