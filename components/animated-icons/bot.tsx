"use client";

import { forwardRef, useImperativeHandle, useState } from "react";
import Bot from "lucide-react/icons/bot";
import type { HTMLAttributes } from "react";

type BotIconHandle = { startAnimation: () => void; stopAnimation: () => void };

export const BotIcon = forwardRef<
  BotIconHandle,
  HTMLAttributes<HTMLDivElement> & { size?: number }
>(function BotIcon({ size = 20, className, ...props }, ref) {
  const [active, setActive] = useState(false);
  useImperativeHandle(
    ref,
    () => ({ startAnimation: () => setActive(true), stopAnimation: () => setActive(false) }),
    [],
  );
  return (
    <div className={className} {...props}>
      <Bot
        size={size}
        aria-hidden="true"
        className={`transition-transform duration-200 ease-out ${active ? "-rotate-6 scale-110" : ""}`}
      />
    </div>
  );
});
