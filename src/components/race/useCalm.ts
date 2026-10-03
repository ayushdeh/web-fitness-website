"use client";

import { useSyncExternalStore } from "react";

import { CHILL_KEY } from "@/components/shell/Providers";

const REDUCED = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-calm"] });
  const media = window.matchMedia(REDUCED);
  media.addEventListener("change", onChange);
  return () => {
    observer.disconnect();
    media.removeEventListener("change", onChange);
  };
}

/** True when the OS asks for reduced motion or the site's Chill Mode is on. Safe to call from handlers and effects. */
export function isCalm(): boolean {
  if (typeof window === "undefined") return false;
  if (document.documentElement.dataset.calm === "true" || window.matchMedia(REDUCED).matches) return true;
  try {
    // Chill Mode is restored from storage just after hydration; reading it here avoids one animated frame.
    return localStorage.getItem(CHILL_KEY) === "1";
  } catch {
    return false;
  }
}

/** Calm level as React state. Motion values are not covered by MotionConfig, so the Circuit checks this itself. */
export function useCalm(): boolean {
  return useSyncExternalStore(subscribe, isCalm, () => false);
}
