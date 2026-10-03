"use client";

import { MotionConfig } from "motion/react";
import { useEffect, type ReactNode } from "react";

import { spring } from "@/components/kit/motion";

export const CHILL_KEY = "wa:chill";

/** App-wide motion settings. Honours the OS reduced-motion setting and the site's own Chill Mode. */
export function Providers({ children }: { children: ReactNode }) {
  useEffect(() => {
    try {
      if (localStorage.getItem(CHILL_KEY) === "1") document.documentElement.dataset.calm = "true";
    } catch {
      // Private mode: no stored preference, nothing to restore.
    }
  }, []);

  return (
    <MotionConfig reducedMotion="user" transition={spring.snappy}>
      {children}
    </MotionConfig>
  );
}
