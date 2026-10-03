"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Keeps the Home numbers live: asks the server for fresh standings once a minute
 * while the tab is visible, and straight away when someone comes back to a tab
 * that has been hidden for longer than that. Renders nothing.
 */
export function HomeRefresher({ everyMs = 60_000 }: { everyMs?: number }) {
  const router = useRouter();

  useEffect(() => {
    let lastRefresh = Date.now();
    const refresh = () => {
      lastRefresh = Date.now();
      router.refresh();
    };
    const timer = setInterval(() => {
      if (!document.hidden) refresh();
    }, everyMs);
    const onVisible = () => {
      if (!document.hidden && Date.now() - lastRefresh >= everyMs) refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [router, everyMs]);

  return null;
}
