"use client";

import { useCallback, useEffect, useState } from "react";

import { celebrate } from "@/components/kit/confetti";
import { Sheet } from "@/components/kit/controls";

import { diffStandings, HYPE_KEY, readSnapshot, readStore, writeSnapshot, writeStore, type AwayMoment } from "./AwaySnapshot";
import { AwayVersus } from "./AwayVersus";

/** One player's place in the table, small enough to keep in localStorage. */
export interface StandingRow {
  id: string;
  name: string;
  colorIndex: number;
  rank: number;
  total: number;
}

export interface WhileYouWereAwayProps {
  /** The table as it stands now, in rank order. */
  rows: StandingRow[];
  /** The signed-in player, or null for a spectator (then nothing is shown). */
  viewerId: string | null;
  /** IST day the standings are for; used to show the recap at most once a day. */
  today: string;
}

/** The sheet waits until the page has painted and settled. */
const OPEN_AFTER_MS = 600;
/** Then it leaves by itself. */
const CLOSE_AFTER_MS = 8000;

/** Chill Mode and the OS reduced-motion setting both mean: no interrupting moments. */
function isCalm(): boolean {
  return document.documentElement.dataset.calm === "true" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * The "while you were away" recap sheet: who passed you, or whom you passed, since your last visit.
 *
 * It compares the table with the snapshot this browser saved on an earlier day, speaks up at most
 * once per IST day, and always saves a fresh snapshot, whether or not it had anything to say.
 */
export function WhileYouWereAway({ rows, viewerId, today }: WhileYouWereAwayProps) {
  const [moment, setMoment] = useState<AwayMoment<StandingRow> | null>(null);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    const timer = setTimeout(() => {
      const snapshot = readSnapshot();
      writeSnapshot(today, rows);
      if (!viewerId) return;
      const next = diffStandings(snapshot, rows, viewerId, today);
      if (!next || isCalm() || readStore(HYPE_KEY) === today) return;
      writeStore(HYPE_KEY, today);
      setMoment(next);
      setOpen(true);
    }, OPEN_AFTER_MS);
    return () => clearTimeout(timer);
  }, [rows, viewerId, today]);

  const kind = moment?.kind;
  useEffect(() => {
    if (!open) return;
    const leave = setTimeout(() => setOpen(false), CLOSE_AFTER_MS);
    // Snow for the viewer's own overtake, timed to the shout landing. Never the gold rain: no money moved.
    const pop = kind === "leapfrog" ? setTimeout(() => void celebrate("snow", { x: 0.5, y: 0.45 }), 550) : undefined;
    return () => {
      clearTimeout(leave);
      clearTimeout(pop);
    };
  }, [open, kind]);

  const revenge = () => {
    setOpen(false);
    // The sheet locks page scrolling while it is open; give it a moment to let go.
    setTimeout(() => window.scrollTo({ top: 0, behavior: "smooth" }), 120);
  };

  return (
    <Sheet open={open && moment !== null} onClose={close} title="While you were away">
      {moment && <AwayVersus moment={moment} seconds={CLOSE_AFTER_MS / 1000} onRevenge={revenge} onNice={close} />}
    </Sheet>
  );
}
