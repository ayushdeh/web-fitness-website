"use client";

import { useRef, type KeyboardEvent, type PointerEvent } from "react";

interface DayStripProps {
  /** Days in each week of the season, e.g. [4, 7, 7, …, 4]. */
  weekSizes: number[];
  /** Days that have started (the last one is today while the season is live). */
  started: number;
  /** Today's day number while the season is live; null before the start and after the buzzer. */
  today: number | null;
  /** The day the track is showing. */
  day: number;
  /** What a screen reader hears for the current position, e.g. "Day 3 of 92, Sat 3 Oct". */
  valueText: string;
  /** `instant` is true while dragging, so positions follow the finger. */
  onSeek: (day: number, instant: boolean) => void;
}

/**
 * The season as 92 pips, grouped by week: past days filled, today in jackpot
 * yellow, days to come hollow. There is no finish line on the track; this is
 * the clock the race runs out on. It is also the replay scrubber.
 */
export function DayStrip({ weekSizes, started, today, day, valueText, onSeek }: DayStripProps) {
  const scrubbable = started >= 1;
  const lastPicked = useRef<number | null>(null);

  const dayUnder = (event: PointerEvent<HTMLDivElement>): number | null => {
    const hit = document.elementFromPoint(event.clientX, event.clientY);
    const pip = hit instanceof HTMLElement ? hit.closest<HTMLElement>("[data-day]") : null;
    return pip ? Math.min(Number(pip.dataset.day), started) : null;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const jump: Record<string, number> = {
      ArrowLeft: day - 1,
      ArrowDown: day - 1,
      ArrowRight: day + 1,
      ArrowUp: day + 1,
      PageDown: day - 7,
      PageUp: day + 7,
      Home: 1,
      End: started,
    };
    if (!(event.key in jump)) return;
    event.preventDefault();
    onSeek(Math.max(1, Math.min(started, jump[event.key])), false);
  };

  const weeks = weekSizes.map((size, week) => {
    const before = weekSizes.slice(0, week).reduce((sum, days) => sum + days, 0);
    return (
      <span key={week} className="flex gap-[2px]">
        {Array.from({ length: size }, (_, i) => {
          const d = before + i + 1;
          const isToday = d === today;
          const past = d <= started && !isToday;
          const shown = scrubbable && d === day && !isToday;
          return (
            <span
              key={d}
              data-day={d}
              className={`block h-5 w-[6px] rounded-[2px] border ${isToday ? "border-ink bg-jackpot" : past ? "border-edge bg-text" : "border-edge"} ${shown ? "outline outline-2 outline-offset-1 outline-arcade" : ""}`}
            />
          );
        })}
      </span>
    );
  });

  if (!scrubbable) {
    return (
      <div className="flex flex-wrap gap-x-[6px] gap-y-1 py-2" aria-hidden="true">
        {weeks}
      </div>
    );
  }

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Replay day"
      aria-orientation="horizontal"
      aria-valuemin={1}
      aria-valuemax={started}
      aria-valuenow={day}
      aria-valuetext={valueText}
      className="flex min-h-11 cursor-pointer touch-pan-y select-none flex-wrap content-center gap-x-[6px] gap-y-1 rounded-lg py-2"
      onKeyDown={onKeyDown}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        const d = dayUnder(event);
        lastPicked.current = d;
        if (d !== null) onSeek(d, false);
      }}
      onPointerMove={(event) => {
        if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
        const d = dayUnder(event);
        if (d === null || d === lastPicked.current) return;
        lastPicked.current = d;
        onSeek(d, true);
      }}
    >
      {weeks}
    </div>
  );
}
