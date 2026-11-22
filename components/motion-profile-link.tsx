"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";

export function MotionProfilePage({ children }: { children: ReactNode }) {
  return (
    <motion.div
      className="motion-profile-page"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}

export function MotionProfileItem({ delay, children }: { delay: number; children: ReactNode }) {
  return (
    <motion.div
      className="motion-profile-item"
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.38, delay, ease: [0.2, 0.8, 0.2, 1] }}
    >
      {children}
    </motion.div>
  );
}

export const MotionProfileLink = MotionProfileItem;
