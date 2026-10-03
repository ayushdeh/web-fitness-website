"use client";

import { motion, useInView } from "motion/react";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

import { heatColor } from "@/components/kit/heat";
import { spring } from "@/components/kit/motion";
import { Empty } from "@/components/kit/ui";
import { compactSteps, formatSteps } from "@/lib/format";

import { CHIP_HIT, N, Numerals } from "./bits";
import type { ChartDay } from "./types";

interface StepBarsProps {
  /** All 92 days, oldest first. */
  days: ChartDay[];
  /** How many of them have started (today included). */
  started: number;
  /** The daily goal, drawn as a dashed line. */
  goal: number;
}

type Range = "14" | "30" | "all";

/** `minSlot` is the narrowest a day may get before the chart scrolls sideways instead of squeezing. */
const RANGES: { id: Range; slots: number; minSlot: number }[] = [
  { id: "14", slots: 14, minSlot: 14 },
  { id: "30", slots: 30, minSlot: 8 },
  { id: "all", slots: 92, minSlot: 5 },
];

const H = 224;
const TOP = 14;
const BOTTOM = 26;
/** Padding inside the plot. The y-axis labels live in their own column, so they stay put when the plot scrolls. */
const LEFT = 6;
const RIGHT = 8;
const PLOT = H - TOP - BOTTOM;
const BASE = TOP + PLOT;

const GROW = {
  hidden: { scaleY: 0 },
  shown: { scaleY: 1, transition: spring.glide },
};

/**
 * Daily steps as bars in the heat ramp, with the dashed goal line and the 7-day mean drawn over them.
 * The chart always shows a full window (14, 30 or all 92 days), so early in the season the days
 * still to come are visible as empty slots rather than a stretched handful of bars.
 */
export function StepBars({ days, started, goal }: StepBarsProps) {
  const [range, setRange] = useState<Range>("14");
  const [box, setBox] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const frame = useRef<HTMLDivElement>(null);
  const inView = useInView(frame, { once: true, amount: 0.3 });

  useEffect(() => {
    const node = frame.current;
    if (!node) return;
    const observer = new ResizeObserver((entries) => setBox(Math.round(entries[0].contentRect.width)));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const { slots, minSlot } = RANGES.find((r) => r.id === range)!;
  const latest = started - 1;
  const end = Math.min(days.length - 1, Math.max(latest, slots - 1));
  const start = Math.max(0, end - slots + 1);
  const view = days.slice(start, end + 1);

  const peak = Math.max(goal * 1.2, ...view.map((d) => Math.max(d.steps, d.mean ?? 0)));
  const stepY = peak > 40_000 ? 20_000 : peak > 20_000 ? 10_000 : 5_000;
  const yMax = Math.ceil(peak / stepY) * stepY;
  const ticks = Array.from({ length: Math.round(yMax / stepY) }, (_, i) => (i + 1) * stepY);

  const width = Math.max(box, LEFT + RIGHT + slots * minSlot);
  const slot = (width - LEFT - RIGHT) / slots;
  const bar = range === "all" ? Math.max(3, Math.min(6, slot - 2)) : Math.min(10, slot - 3);
  const edge = bar >= 6 ? 2 : 1.25;
  const x = (i: number) => LEFT + (i + 0.5) * slot;
  const y = (value: number) => TOP + PLOT * (1 - Math.min(value, yMax) / yMax);
  const labelEvery = slot * 7 >= 46 ? 7 : 14;
  const scrolls = box > 0 && width > box;
  // When the window is wider than the card, start with the latest day in view.
  const scrollTo = scrolls ? Math.max(0, x(Math.max(0, latest - start)) - box + 48) : 0;

  useEffect(() => {
    if (frame.current) frame.current.scrollLeft = scrollTo;
  }, [scrollTo]);

  if (started <= 0) {
    return <Empty>No steps yet. The first bar lands on day one.</Empty>;
  }

  const meanPoints = view.map((d, i) => (d.mean === null ? null : ([x(i), y(d.mean)] as const))).filter((p) => p !== null);
  const meanPath = meanPoints.map(([px, py], i) => `${i ? "L" : "M"}${px.toFixed(1)} ${py.toFixed(1)}`).join("");
  const lastMean = [...days].reverse().find((d) => d.mean !== null)?.mean ?? null;
  const logged = view.filter((d) => d.state === "played");
  const best = logged.reduce<ChartDay | null>((top, d) => (!top || d.steps > top.steps ? d : top), null);
  const shownAt = picked !== null && picked >= start && picked <= end ? picked - start : null;
  const shown = shownAt !== null ? view[shownAt] : null;
  const summary = `Daily steps, ${range === "all" ? "all 92 days" : `a ${slots}-day window`}. ${logged.length} days logged.${best ? ` Highest: ${formatSteps(best.steps)} on ${best.long}.` : ""}${
    lastMean !== null ? ` Latest 7-day average: ${formatSteps(lastMean)}.` : ""
  }`;

  const onPointer = (index: number) => (event: PointerEvent<SVGRectElement>) => {
    if (event.pointerType === "mouse") setPicked(index);
  };

  // The chart is one keyboard stop: arrows walk the days, Home and End jump to the ends of the window.
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const from = shownAt !== null ? start + shownAt : Math.min(end, Math.max(start, latest));
    const to = { ArrowLeft: Math.max(start, from - 1), ArrowRight: Math.min(end, from + 1), Home: start, End: end }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    // The first arrow press lands on the latest day rather than skipping past it.
    setPicked(shownAt === null && event.key.startsWith("Arrow") ? from : to);
  };

  return (
    <div className="stack !gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h3 className="name">Daily steps</h3>
        <div className="flex gap-2" role="group" aria-label="Days shown">
          {RANGES.map((r) => (
            <button
              key={r.id}
              type="button"
              className={`chip ${CHIP_HIT}`}
              data-selected={r.id === range}
              aria-pressed={r.id === range}
              onClick={() => {
                setRange(r.id);
                setPicked(null);
              }}
            >
              {r.id === "all" ? (
                "All"
              ) : (
                <>
                  <span className="num text-[15px]">{r.slots}</span> days
                </>
              )}
            </button>
          ))}
        </div>
      </div>

      <p className="caption min-h-[18px]" aria-live="polite">
        {shown ? (
          shown.state === "played" ? (
            <>
              <Numerals text={shown.long} />: <N>{formatSteps(shown.steps)}</N> steps{shown.today ? " so far" : ""}
              {shown.mean !== null && (
                <>
                  {" "}
                  · 7-day average <N>{formatSteps(shown.mean)}</N>
                </>
              )}
            </>
          ) : (
            <>
              <Numerals text={shown.long} />: {shown.state === "future" ? "still to come" : shown.state === "pending" ? "no steps yet today" : "nothing logged"}
            </>
          )
        ) : lastMean !== null ? (
          <>
            7-day average: <N>{formatSteps(lastMean)}</N> a day. Tap a bar, or use the arrow keys, for the exact count.
          </>
        ) : (
          "The 7-day average starts once a day has closed. Tap a bar, or use the arrow keys, for the exact count."
        )}
      </p>

      <div className="flex">
        <div className="relative w-8 shrink-0" style={{ height: H }} aria-hidden="true">
          {ticks.map((tick) => (
            <span key={tick} className="num num-sm absolute right-1.5 -translate-y-1/2 text-text-2" style={{ top: y(tick) }}>
              {compactSteps(tick)}
            </span>
          ))}
        </div>
        <div
          ref={frame}
          tabIndex={0}
          role="group"
          aria-label="Daily steps chart. Left and right arrows move between days."
          onKeyDown={onKey}
          onBlur={() => setPicked(null)}
          className="min-w-0 flex-1 overflow-x-auto overscroll-x-contain rounded-md [scrollbar-width:thin]"
        >
          <svg width={box > 0 ? width : "100%"} height={H} className="block" role="img" aria-label={summary} onPointerLeave={(event) => event.pointerType === "mouse" && setPicked(null)}>
            {/* gridlines and the goal */}
            {ticks.map((tick) => (tick === goal ? null : <line key={tick} x1="0" x2="100%" y1={y(tick)} y2={y(tick)} stroke="var(--color-line)" strokeWidth="1.5" />))}
            <line x1="0" x2="100%" y1={BASE} y2={BASE} stroke="var(--color-edge)" strokeWidth="2" />
            {goal <= yMax && <line x1="0" x2="100%" y1={y(goal)} y2={y(goal)} stroke="var(--color-edge)" strokeWidth="2" strokeDasharray="6 5" />}

            {box > 0 && (
              <>
                {/* x axis: a tick every seven days */}
                {view.map((d, i) =>
                  (start + i) % 7 === 0 ? (
                    <g key={d.label}>
                      <line x1={x(i)} x2={x(i)} y1={BASE} y2={BASE + 5} stroke="var(--color-edge)" strokeWidth="2" />
                      {(start + i) % labelEvery === 0 &&
                        // A label on the first or last few days would run off the edge, so it is pinned to it instead.
                        (x(i) > width - 26 ? (
                          <text x={width - 1} y={H - 4} textAnchor="end" className="num num-sm fill-text-2">
                            {d.label}
                          </text>
                        ) : x(i) < (d.label.length > 5 ? 20 : 16) ? (
                          <text x={1} y={H - 4} textAnchor="start" className="num num-sm fill-text-2">
                            {d.label}
                          </text>
                        ) : (
                          <text x={x(i)} y={H - 4} textAnchor="middle" className="num num-sm fill-text-2">
                            {d.label}
                          </text>
                        ))}
                    </g>
                  ) : null,
                )}

                {shownAt !== null && <rect x={x(shownAt) - slot / 2} y={TOP} width={slot} height={PLOT} fill="var(--color-line)" opacity="0.6" />}

                <motion.g key={range} initial="hidden" animate={inView ? "shown" : "hidden"} transition={{ staggerChildren: 0.012 }}>
                  {view.map((d, i) => {
                    const left = x(i) - bar / 2;
                    if (d.state === "future" || d.state === "pending") {
                      return <circle key={d.label} cx={x(i)} cy={BASE - 5} r={Math.min(1.5, bar / 3)} fill="var(--color-text-2)" opacity="0.5" />;
                    }
                    if (d.state === "missed") {
                      return <rect key={d.label} x={left} y={BASE - 7} width={bar} height={6} rx="2" fill="none" stroke="var(--color-text-2)" strokeWidth="1.25" strokeDasharray="2 2" />;
                    }
                    const top = Math.min(y(d.steps), BASE - 3);
                    const height = BASE - top;
                    return (
                      <motion.g key={d.label} variants={GROW} style={{ originY: 1 }}>
                        <rect
                          x={left}
                          y={top}
                          width={bar}
                          height={height}
                          rx={Math.min(3, bar / 2)}
                          fill={heatColor(d.steps)}
                          stroke="var(--color-edge)"
                          strokeWidth={edge}
                          strokeDasharray={d.today ? "3 2" : undefined}
                        />
                        {d.won && <rect x={left} y={top} width={bar} height={Math.min(4, height)} rx={Math.min(2, bar / 2)} fill="var(--color-grape)" stroke="var(--color-edge)" strokeWidth={edge} />}
                      </motion.g>
                    );
                  })}
                </motion.g>

                {/* the 7-day mean, drawn twice so it reads on any bar colour */}
                {/* Not drawn while every day in view is empty: a flat line on the baseline only smudges the markers there. */}
                {meanPoints.length > 0 && view.some((d) => d.steps > 0) && (
                  <motion.g key={`mean-${range}`} initial={{ opacity: 0 }} animate={{ opacity: inView ? 1 : 0 }} transition={{ duration: 0.4, delay: 0.35 }} fill="none" strokeLinecap="round" strokeLinejoin="round">
                    {meanPoints.length > 1 && (
                      <>
                        <path d={meanPath} stroke="var(--color-chart-under)" strokeWidth="5" />
                        <path d={meanPath} stroke="var(--color-arcade)" strokeWidth="3" />
                      </>
                    )}
                    <circle cx={meanPoints[meanPoints.length - 1][0]} cy={meanPoints[meanPoints.length - 1][1]} r="4" fill="var(--color-arcade)" stroke="var(--color-chart-under)" strokeWidth="2" />
                  </motion.g>
                )}

                {/* one hit area per day */}
                {view.map((d, i) => (
                  <rect key={d.label} x={x(i) - slot / 2} y={0} width={slot} height={BASE} fill="transparent" onPointerEnter={onPointer(start + i)} onClick={() => setPicked(start + i)} />
                ))}
              </>
            )}
          </svg>
        </div>
      </div>

      <ul className="caption flex flex-wrap items-center gap-x-4 gap-y-1.5" aria-label="Legend">
        <li className="flex items-center gap-1.5">
          <svg width="22" height="8" aria-hidden="true">
            <line x1="1" x2="21" y1="4" y2="4" stroke="var(--color-edge)" strokeWidth="2" strokeDasharray="6 5" />
          </svg>
          <span>
            <N>{formatSteps(goal)}</N> goal
          </span>
        </li>
        <li className="flex items-center gap-1.5">
          <svg width="22" height="8" aria-hidden="true">
            <line x1="2" x2="20" y1="4" y2="4" stroke="var(--color-chart-under)" strokeWidth="5" strokeLinecap="round" />
            <line x1="2" x2="20" y1="4" y2="4" stroke="var(--color-arcade)" strokeWidth="3" strokeLinecap="round" />
          </svg>
          <span>
            <N>7</N>-day average
          </span>
        </li>
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-2 w-4 rounded-[3px] border-2 border-edge bg-grape" aria-hidden="true" />
          Day won (for fun)
        </li>
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-3.5 w-3 rounded-[3px] border-2 border-dashed border-edge" aria-hidden="true" />
          Today, still counting
        </li>
      </ul>
      {scrolls && <p className="caption">Swipe the chart sideways for earlier days.</p>}
    </div>
  );
}
