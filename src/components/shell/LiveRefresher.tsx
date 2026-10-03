"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

const POLL_MS = 60_000;
// A little under the poll interval, so the tick after a refresh is not judged "still fresh" by a few milliseconds.
const STALE_MS = 55_000;

/**
 * Keeps the numbers live on every page. The scorebug and footer live in the layout,
 * which Next does not re-render when you move between pages, so this asks for fresh
 * standings whenever what is on screen is more than a minute old: on moving to
 * another page, on coming back to the tab, on getting signal back, and once a
 * minute while Home is open.
 *
 * A refresh that fails makes Next reload the whole page, which on a phone with no
 * signal means the browser's "no internet" screen. So it checks /api/ping first
 * and stays quiet when the site cannot be reached. Renders nothing.
 */
export function LiveRefresher() {
  const router = useRouter();
  const pathname = usePathname();
  const freshAt = useRef(0);
  const checking = useRef(false);
  const refreshIfStale = useRef<() => void>(() => undefined);

  useEffect(() => {
    freshAt.current = Date.now();
    refreshIfStale.current = async () => {
      if (checking.current || document.hidden || navigator.onLine === false) return;
      if (Date.now() - freshAt.current < STALE_MS) return;
      checking.current = true;
      try {
        const ping = await fetch("/api/ping", { cache: "no-store" });
        if (ping.ok) {
          freshAt.current = Date.now();
          router.refresh();
        }
      } catch {
        // No signal. The next tick, tab switch or "online" event tries again.
      } finally {
        checking.current = false;
      }
    };

    const check = () => refreshIfStale.current();
    document.addEventListener("visibilitychange", check);
    window.addEventListener("online", check);
    return () => {
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("online", check);
    };
  }, [router]);

  // Moving to another page brings a fresh page but leaves the layout as it was.
  useEffect(() => {
    refreshIfStale.current();
    if (pathname !== "/") return;
    const timer = setInterval(() => refreshIfStale.current(), POLL_MS);
    return () => clearInterval(timer);
  }, [pathname]);

  return null;
}
