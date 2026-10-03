"use client";

import { BadgeCheck, ChevronLeft, ChevronRight, Flame as FlameIcon, Hourglass, TriangleAlert } from "lucide-react";
import { motion } from "motion/react";
import { useCallback, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";

import { Sheet } from "@/components/kit/controls";
import { Crown } from "@/components/kit/glyphs";
import { HEAT, heatColor } from "@/components/kit/heat";
import { spring } from "@/components/kit/motion";
import { Button, Empty, ForFun, IconCoin } from "@/components/kit/ui";
import { formatKm, formatMinutes, formatSteps } from "@/lib/format";

import { Numerals, SourceTag, Swatch } from "./bits";
import type { HeatDay } from "./types";

interface Heatmap92Props {
  /** All 92 days, oldest first. */
  days: HeatDay[];
  /** The player's name, for labels. */
  name: string;
  /** The viewer is looking at their own profile. */
  isYou: boolean;
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const WEEKS = Array.from({ length: 14 }, (_, i) => i + 1);
const BIG_DAY = 30_000;

/**
 * Where a cell sits. Phones: weekdays across, weeks down. Desktop: weeks across, weekdays down.
 * `--d` is the weekday (0 = Monday) and `--w` the week (1–14); the first row and column hold the labels.
 */
const PLACE = "col-start-[calc(var(--d)+2)] row-start-[calc(var(--w)+1)] lg:col-start-[calc(var(--w)+1)] lg:row-start-[calc(var(--d)+2)]";
const CELL = "relative flex h-[34px] min-w-0 items-center justify-center overflow-hidden rounded-[var(--radius-cell)] border-2 lg:h-11";
/** Rings are drawn outside the cell with a card-coloured gap, so they read on any heat colour. */
const RING_TODAY = "shadow-[0_0_0_1.5px_var(--color-card),0_0_0_3.5px_var(--color-text)]";
const RING_PICKED = "lg:shadow-[0_0_0_2px_var(--color-card),0_0_0_4.5px_var(--color-arcade)]";

const POP = {
  hidden: { opacity: 0, scale: 0.6 },
  shown: { opacity: 1, scale: 1, transition: spring.snappy },
};

/** Desktop shows the picked day in a panel under the grid; phones open a sheet. */
function isWide(): boolean {
  return window.matchMedia("(min-width: 1024px)").matches;
}

/** Steps in thousands, as the cell shows them: 12,412 becomes "12.4". */
function thousands(steps: number): string {
  return steps >= 99_950 ? String(Math.round(steps / 1000)) : (steps / 1000).toFixed(1);
}

function describe(d: HeatDay): string {
  const head = `Day ${d.n}, ${d.label}`;
  if (d.state === "played") return `${head}: ${formatSteps(d.steps)} steps${d.today ? " so far" : ""}${d.won ? ", day won" : ""}`;
  if (d.state === "pending") return `${head}: no steps yet today`;
  return `${head}: nothing logged`;
}

/**
 * All 92 days as a grid of cells coloured by the heat ramp. Past and present days are buttons:
 * one of them holds the tab stop and the arrow keys move between them. Picking a day shows its
 * details, in a sheet on phones and in the panel under the grid on desktop.
 */
export function Heatmap92({ days, name, isYou }: Heatmap92Props) {
  // Days that have started. Future days are not interactive.
  const last = days.reduce((latest, d, i) => (d.state === "future" ? latest : i), -1);
  const [cursor, setCursor] = useState(Math.max(0, last));
  const [picked, setPicked] = useState(Math.max(0, last));
  const [open, setOpen] = useState(false);
  const cells = useRef<(HTMLButtonElement | null)[]>([]);
  const close = useCallback(() => setOpen(false), []);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // Read the position from the focused cell itself, so held-down keys never act on a stale index.
    const from = cells.current.indexOf(event.target as HTMLButtonElement);
    if (from < 0) return;
    // Desktop turns the grid on its side, so the arrows swap meaning with it.
    const wide = isWide();
    const moves: Record<string, number> = {
      ArrowLeft: wide ? -7 : -1,
      ArrowRight: wide ? 7 : 1,
      ArrowUp: wide ? -1 : -7,
      ArrowDown: wide ? 1 : 7,
      Home: -from,
      End: last - from,
    };
    const move = moves[event.key];
    if (move === undefined) return;
    event.preventDefault();
    const next = from + move;
    if (next < 0 || next > last) return;
    cells.current[next]?.focus();
  };

  const shown = last >= 0 ? days[Math.min(picked, last)] : undefined;

  return (
    <div className="stack !gap-4">
      <motion.div
        role="group"
        aria-label={`${name}: steps on each of the 92 days. Arrow keys move between days; Enter opens a day.`}
        className="grid grid-cols-[24px_repeat(7,minmax(0,1fr))] gap-1 lg:grid-cols-[34px_repeat(14,minmax(0,1fr))]"
        initial="hidden"
        whileInView="shown"
        viewport={{ once: true, amount: 0.05 }}
        transition={{ staggerChildren: 0.006 }}
        onKeyDown={onKeyDown}
      >
        {WEEKDAYS.map((weekday, d) => (
          <span
            key={weekday}
            className="label col-start-[calc(var(--d)+2)] row-start-1 flex items-end justify-center overflow-hidden pb-0.5 !text-[11px] !tracking-normal text-text-2 lg:col-start-1 lg:row-start-[calc(var(--d)+2)] lg:items-center lg:justify-start lg:pb-0"
            style={{ "--d": d } as CSSProperties}
            aria-hidden="true"
          >
            {weekday}
          </span>
        ))}
        {WEEKS.map((week) => (
          <span
            key={week}
            className="num col-start-1 row-start-[calc(var(--w)+1)] flex items-center text-[13px] !font-semibold text-text-2 lg:col-start-[calc(var(--w)+1)] lg:row-start-1 lg:justify-center lg:pb-0.5"
            style={{ "--w": week } as CSSProperties}
            aria-hidden="true"
          >
            W{week}
          </span>
        ))}

        {days.map((d, i) => {
          const place = { "--d": d.weekday, "--w": d.week } as CSSProperties;
          if (d.state === "future") {
            return <motion.div key={d.day} variants={POP} className={`${CELL} ${PLACE} border-dashed border-line`} style={place} aria-hidden="true" />;
          }
          const played = d.state === "played";
          const big = played && d.steps >= BIG_DAY;
          return (
            <motion.button
              key={d.day}
              type="button"
              ref={(node) => {
                cells.current[i] = node;
              }}
              variants={POP}
              tabIndex={i === cursor ? 0 : -1}
              aria-label={describe(d)}
              aria-pressed={i === picked}
              title={describe(d)}
              onFocus={() => {
                setCursor(i);
                if (isWide()) setPicked(i);
              }}
              onClick={() => {
                setCursor(i);
                setPicked(i);
                if (!isWide()) setOpen(true);
              }}
              className={`${CELL} ${PLACE} ${played ? "border-edge text-ink" : "border-dashed border-edge text-text-2"} ${big ? "items-end pb-px" : ""} ${d.today ? RING_TODAY : ""} ${
                i === picked ? RING_PICKED : ""
              }`}
              style={{ ...place, background: played ? heatColor(d.steps) : undefined }}
            >
              {played ? (
                <span className="num text-[11px] !font-semibold min-[360px]:text-[13px]">{thousands(d.steps)}</span>
              ) : d.state === "pending" ? (
                <Hourglass size={13} strokeWidth={2.75} aria-hidden="true" />
              ) : (
                <span className="text-[13px] font-black">?</span>
              )}
              {d.won && <span className="absolute right-0 top-0 border-[6px] border-transparent border-r-grape border-t-grape" aria-hidden="true" />}
              {big && <FlameIcon size={10} strokeWidth={3} className="absolute left-0.5 top-0.5" aria-hidden="true" />}
            </motion.button>
          );
        })}
      </motion.div>

      <Legend />

      {shown && (
        <div role="region" aria-label="Selected day" className="hidden min-h-[188px] border-t-2 border-line pt-4 lg:block">
          <DayDetail d={shown} name={name} isYou={isYou} wide />
        </div>
      )}

      <Sheet open={open} onClose={close} title="Day details">
        {shown && (
          <div className="stack !gap-4">
            <DayDetail d={shown} name={name} isYou={isYou} />
            <div className="flex items-center justify-between gap-3 border-t-2 border-line pt-4">
              <Button onClick={() => setPicked((p) => Math.max(0, p - 1))} disabled={picked <= 0} aria-label="Earlier day">
                <ChevronLeft size={18} strokeWidth={3} aria-hidden="true" />
                Earlier
              </Button>
              <Button onClick={() => setPicked((p) => Math.min(last, p + 1))} disabled={picked >= last} aria-label="Later day">
                Later
                <ChevronRight size={18} strokeWidth={3} aria-hidden="true" />
              </Button>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}

/** What the fills and markers mean. The ramp is the same for every player. */
function Legend() {
  const ramp = ["Under 5k", "5k+", "10k+", "15k+", "20k+"];
  return (
    <ul className="caption flex flex-wrap items-center gap-x-3 gap-y-2" aria-label="Legend">
      {ramp.map((label, i) => (
        <li key={label} className="flex items-center gap-1.5">
          <Swatch color={HEAT[i + 1]} />
          <span className="num num-sm">{label}</span>
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <Swatch color={HEAT[4]}>
          <span className="absolute right-0 top-0 border-[4px] border-transparent border-r-grape border-t-grape" />
        </Swatch>
        Day won (for fun)
      </li>
      <li className="flex items-center gap-1.5">
        <Swatch color={HEAT[5]}>
          <FlameIcon size={9} strokeWidth={3.5} />
        </Swatch>
        <span className="num num-sm">30k+</span>
      </li>
      <li className="flex items-center gap-1.5">
        <Swatch dashed>
          <span className="text-[10px] font-black leading-none">?</span>
        </Swatch>
        No entry
      </li>
      <li className="flex items-center gap-1.5">
        <span className="inline-flex h-4 w-4 shrink-0 rounded-[5px] border-2 border-dashed border-line" aria-hidden="true" />
        Still to come
      </li>
    </ul>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="well px-2.5 py-2">
      <dt className="label text-text-2">{label}</dt>
      <dd className="num num-md mt-1">{value}</dd>
    </div>
  );
}

/**
 * One day in full: "Day 23 · Fri 23 Oct", the numbers, where they came from, the crown and that day's workouts.
 * `wide` lays it out in two columns for the desktop panel; the sheet stacks it.
 */
function DayDetail({ d, name, isYou, wide = false }: { d: HeatDay; name: string; isYou: boolean; wide?: boolean }) {
  const head = (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="num num-lg">Day {d.n}</span>
      <span className="text-text-2" aria-hidden="true">
        ·
      </span>
      <span className="name">
        <Numerals text={d.label} />
      </span>
      {d.today && <span className={`chip face-fire ${wide ? "" : "ml-auto"}`}>Provisional</span>}
    </p>
  );

  if (d.state !== "played") {
    return (
      <div className="stack !gap-4">
        {head}
        {d.state === "pending" ? (
          <Empty>{isYou ? "No steps yet today. The scoreboard is judging you quietly." : `No steps from ${name} yet today. The scoreboard is judging quietly.`}</Empty>
        ) : (
          <Empty
            action={
              isYou ? (
                <Button href="/sync" size="sm">
                  Log steps
                </Button>
              ) : undefined
            }
          >
            Nothing logged for this day. Not a single step made it to the scoreboard.
          </Empty>
        )}
      </div>
    );
  }

  return (
    <div className={wide ? "grid grid-cols-[minmax(0,5fr)_minmax(0,7fr)] items-start gap-x-8" : "stack !gap-4"}>
      <div className="stack !gap-3">
        {head}
        <div>
          <p className="label text-text-2">Steps</p>
          <p className="num num-xl mt-1">{formatSteps(d.steps)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {d.source && <SourceTag source={d.source} />}
          {d.verified ? (
            <span className="chip face-go">
              <BadgeCheck size={13} strokeWidth={3} aria-hidden="true" />
              Verified
            </span>
          ) : (
            <span className="chip">Not verified yet</span>
          )}
          {d.flagged && (
            <span className="chip face-fire">
              <TriangleAlert size={13} strokeWidth={3} aria-hidden="true" />
              Needs proof
            </span>
          )}
        </div>
      </div>

      <div className="stack !gap-3">
        <dl className="grid grid-cols-3 gap-2">
          <Fact label="Distance" value={d.km !== null ? `${formatKm(d.km)} km` : "–"} />
          <Fact label="Active" value={d.minutes !== null ? formatMinutes(d.minutes) : "–"} />
          <Fact label="Calories" value={d.kcal !== null ? formatSteps(d.kcal) : "–"} />
        </dl>

        {d.won && (
          <div className="well flex items-center gap-3 px-3 py-2.5">
            <span className="w-8 shrink-0">
              <Crown />
            </span>
            <p className="flex-1 font-extrabold leading-snug">Day won. Nobody out-stepped {isYou ? "you" : name}.</p>
            <ForFun />
          </div>
        )}

        {d.workouts.length > 0 && (
          <div>
            <p className="label mb-2 text-text-2">Workouts that day</p>
            <ul className="stack !gap-2">
              {d.workouts.map((w) => (
                <li key={w.id} className="flex items-center gap-3">
                  <IconCoin name={w.icon} tone="arcade" size={32} />
                  <span className="min-w-0 flex-1">
                    <span className="name block truncate">{w.name}</span>
                    <span className="caption block">{w.typeLabel}</span>
                  </span>
                  <span className="num num-sm shrink-0 text-right">
                    {formatMinutes(w.durationMin)}
                    {w.distanceKm ? ` · ${formatKm(w.distanceKm)} km` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
