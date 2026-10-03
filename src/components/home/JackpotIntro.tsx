"use client";

import { useEffect, useState, type ReactNode } from "react";

import { COMPETITION } from "@/lib/config";

const DAY_MS = 86_400_000;

interface JackpotIntroProps {
  /** True when the visitor has already seen the hero on this IST day (read from the cookie on the server). */
  seen: boolean;
  /** The IST day the standings are for; stored as the cookie's value. */
  day: string;
  cookie: string;
  children: ReactNode;
}

/**
 * Phones get the hero once a day; desktop always has room for it.
 * The first visit of the day shows it and stores the day in a cookie, so the
 * server leaves it out on phones from the next page load. The decision made
 * at mount is kept for the life of the page: the minute-by-minute refresh
 * must not pull the hero out from under someone who is looking at it.
 */
export function JackpotIntro({ seen, day, cookie, children }: JackpotIntroProps) {
  const [first] = useState({ seen, day });
  // A new day (midnight passes, or a different day is previewed) starts over with the server's answer.
  const hideOnPhones = first.day === day ? first.seen : seen;

  useEffect(() => {
    if (seen) return;
    // The cookie lapses at the next IST midnight on the real clock, whichever day is being shown.
    const offset = COMPETITION.utcOffsetMinutes * 60_000;
    const nextMidnight = (Math.floor((Date.now() + offset) / DAY_MS) + 1) * DAY_MS - offset;
    document.cookie = `${cookie}=${day}; path=/; expires=${new Date(nextMidnight).toUTCString()}; samesite=lax`;
  }, [seen, day, cookie]);

  return <div className={hideOnPhones ? "hidden lg:block" : undefined}>{children}</div>;
}
