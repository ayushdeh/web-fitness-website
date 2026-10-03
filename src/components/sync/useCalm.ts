"use client";

import { useSyncExternalStore } from "react";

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

function isCalm(): boolean {
  return document.documentElement.dataset.calm === "true" || window.matchMedia(REDUCED).matches;
}

/** True in Chill Mode or when the OS asks for reduced motion: flourishes are skipped, results still show. */
export function useCalm(): boolean {
  return useSyncExternalStore(subscribe, isCalm, () => false);
}
