"use client";

import NumberFlow from "@number-flow/react";
import { useEffect, useState } from "react";
import { flushSync } from "react-dom";

/** Keep server-rendered values accurate and animate when the underlying count changes. */
export function DashboardNumber({
  value,
  decimals = 0,
  suffix = "",
  animateOnMount = false,
}: {
  value: number;
  decimals?: number;
  suffix?: string;
  animateOnMount?: boolean;
}) {
  const [starting, setStarting] = useState(false);
  useEffect(() => {
    if (!animateOnMount || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let secondFrame = 0;
    const firstFrame = requestAnimationFrame(() => {
      flushSync(() => setStarting(true));
      secondFrame = requestAnimationFrame(() => setStarting(false));
    });
    return () => {
      cancelAnimationFrame(firstFrame);
      cancelAnimationFrame(secondFrame);
    };
  }, [animateOnMount]);

  return (
    <NumberFlow
      value={starting ? 0 : value}
      animated={!starting}
      aria-label={`${value.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${suffix}`}
      locales="en-US"
      format={{ minimumFractionDigits: decimals, maximumFractionDigits: decimals }}
      suffix={suffix}
      transformTiming={{
        duration: animateOnMount ? 250 : 400,
        easing: "cubic-bezier(0.23, 1, 0.32, 1)",
      }}
      opacityTiming={{ duration: 180, easing: "ease-out" }}
    />
  );
}
