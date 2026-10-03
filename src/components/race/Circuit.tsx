"use client";

import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { AnimatePresence, animate, motion, useInView, useMotionValue, useMotionValueEvent, useTransform, type MotionValue } from "motion/react";
import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { Segmented } from "@/components/kit/controls";
import { Sled } from "@/components/kit/figures";
import { spring, STAGGER } from "@/components/kit/motion";
import { numerals } from "@/components/kit/numerals";
import { Paisa } from "@/components/kit/Paisa";
import { Button, RankPlate } from "@/components/kit/ui";
import { formatDay, formatDayLong } from "@/lib/dates";
import { playerNumber } from "@/lib/identity";

import { DayStrip } from "./DayStrip";
import { axisLabel, dayOf, frameAt, gapText, gateLabel, GATES, niceTicks, orderAt, pct, seriesOf, unit, type Camera, type Frame, type RaceView, type Racer } from "./model";
import { RacerCard } from "./RacerCard";
import { useRace } from "./RaceProvider";
import { isCalm, useCalm } from "./useCalm";

/*
 * THE CIRCUIT. One lane per racer, a sled on each, Paisa fleeing with the flag.
 *
 * Nothing re-renders per frame. Two motion values drive every transform:
 * `progress` (days since the start, fractional during a replay) and `cam`
 * (0 = PACK, 1 = FULL). They feed one derived `frame`, and each sled, ghost,
 * trail, tick and gate reads its position from that. Positions are percentages
 * of the plot width, so the track needs no measuring and renders on the server.
 */

/** Column template shared by the ruler, the lanes and the two overlay layers. */
const COLS = "grid grid-cols-[var(--col-l)_minmax(0,1fr)_var(--col-r)]";
/** Sizes: 44px lanes and 48px sleds on phones, 52px lanes and 64px sleds from 1024px. */
const SIZES =
  "[--col-l:72px] [--col-r:62px] [--lane-h:44px] [--pad-l:28px] [--pad-r:56px] [--sled:48px] [--paisa-x:22px] lg:[--col-l:168px] lg:[--col-r:96px] lg:[--lane-h:52px] lg:[--pad-l:44px] lg:[--pad-r:64px] lg:[--sled:64px] lg:[--paisa-x:56px]";
/** The plot: the part of the track cell that the visible stretch of the race maps onto. */
const PLOT = "absolute left-[var(--pad-l)] right-[var(--pad-r)] block";

/** Sled Dash: every lane takes this long, each starting 45ms after the one above. */
const INTRO_SECONDS = 1.2;
const DASH_SECONDS = 0.8;
/** Season Replay: 220ms a day, slowed down while the season is only a few days old. */
const DAY_SECONDS = 0.22;
const SHORTEST_REPLAY = 2.4;
const BURST_MS = 900;

/** How far a lane has dashed from its ghost (0) to its sled position (1), given the shared intro clock. */
function dash(clock: number, delay: number): number {
  const t = Math.min(1, Math.max(0, (clock * INTRO_SECONDS - delay) / DASH_SECONDS));
  return 1 - (1 - t) ** 3;
}

interface Burst {
  key: number;
  /** The lane boundary the sticker sits on (1 = between the first and second lane). */
  boundary: number;
  /** Position along the plot. */
  at: string;
}

export function Circuit({ view, summary }: { view: RaceView; summary: ReactNode }) {
  const { racers, phase, totalDays } = view;
  const n = view.days.length;
  const { selectedId, focus, select } = useRace();
  const calm = useCalm();

  const series = useMemo(() => seriesOf(racers), [racers]);
  /** Rank order after each day: orders[d][slot] is an index into `racers`. */
  const orders = useMemo(() => {
    const names = racers.map((racer) => racer.name);
    return Array.from({ length: n + 1 }, (_, d) => orderAt(series, names, d));
  }, [racers, series, n]);

  const progress = useMotionValue(n);
  const cam = useMotionValue(0);
  const intro = useMotionValue(0);
  const frame = useTransform(() => frameAt(series, progress.get(), cam.get()));
  const paisaX = useTransform(() => {
    const f = frame.get();
    const ghost = unit(f, f.ghosts[f.leader] ?? 0);
    const sled = unit(f, f.values[f.leader] ?? 0);
    return pct(ghost + (sled - ghost) * dash(intro.get(), 0));
  });
  const breakOpacity = useTransform(() => Math.max(0, Math.min(1, 1 - cam.get())));

  const [camera, setCamera] = useState<Camera>("pack");
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<1 | 2>(1);
  /** The replay day on show; null follows the live picture. */
  const [scrub, setScrub] = useState<number | null>(null);
  const [bursts, setBursts] = useState<Burst[]>([]);

  const day = scrub === null ? n : Math.min(scrub, n);
  const isLive = day >= n;
  const order = orders[day] ?? orders[n];
  /** The picture once the current day and camera have settled: drives the text (ranks, gaps, ruler labels). */
  const settled = useMemo(() => frameAt(series, day, camera === "full" ? 1 : 0), [series, day, camera]);
  const ticks = useMemo(() => niceTicks(settled.lo, settled.hi).filter((value) => value >= 0), [settled]);
  const tickStep = ticks.length > 1 ? ticks[1] - ticks[0] : 1000;
  // On phones under 390px the ruler has room for a label about every two thirds of its width; up to 640px, twice as many.
  const labelEvery = Math.max(1, Math.ceil((0.65 * (settled.hi - settled.lo)) / tickStep));
  const labelEveryWide = Math.max(1, Math.ceil(labelEvery / 2));
  // Until somebody has a step, the first lane is only first in the alphabet.
  const started = settled.values.some((value) => value > 0);

  const lastDay = useRef(n);
  const followLive = useRef(true);
  const burstKey = useRef(0);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const stage = useRef<HTMLDivElement>(null);
  const inView = useInView(stage, { once: true, amount: 0.2 });

  useMotionValueEvent(progress, "change", (p) => {
    const d = dayOf(p, n);
    followLive.current = d >= n;
    if (d === lastDay.current) return;
    const previous = lastDay.current;
    lastDay.current = d;
    setScrub(d >= n ? null : d);
    if (!playing || d !== previous + 1) return;

    // An overtake: anyone who sits higher after this day than before it.
    const before = orders[previous];
    const after = orders[d];
    const f = frameAt(series, d, cam.get());
    const fresh: Burst[] = [];
    after.forEach((racerIndex, slot) => {
      if (before.indexOf(racerIndex) > slot) fresh.push({ key: ++burstKey.current, boundary: slot + 1, at: pct(unit(f, f.values[racerIndex])) });
    });
    if (!fresh.length) return;
    const shown = fresh.slice(-3);
    setBursts((list) => [...list, ...shown].slice(-3));
    for (const burst of shown) {
      const timer = setTimeout(() => {
        timers.current.delete(timer);
        setBursts((list) => list.filter((item) => item.key !== burst.key));
      }, BURST_MS);
      timers.current.add(timer);
    }
  });
  useMotionValueEvent(progress, "animationComplete", () => setPlaying(false));
  useMotionValueEvent(progress, "animationCancel", () => setPlaying(false));

  // Sled Dash: when the track scrolls into view, every sled runs from yesterday's ghost to where it is now.
  useEffect(() => {
    if (!inView) return;
    if (isCalm()) {
      intro.jump(1);
      return;
    }
    animate(intro, 1, { duration: INTRO_SECONDS, ease: "linear" });
    return () => intro.stop();
  }, [inView, intro]);

  // Chill Mode or reduced motion switched on mid-flight: stop everything where it would have landed.
  useEffect(() => {
    if (!calm) return;
    const landed = Math.ceil(progress.get() - 1e-6);
    progress.jump(landed);
    cam.jump(camera === "full" ? 1 : 0);
    intro.jump(1);
  }, [calm, camera, progress, cam, intro]);

  // A new day or a fresh sync while watching live: keep the clock pinned to now.
  useEffect(() => {
    if (followLive.current || progress.get() > n) progress.jump(n);
  }, [n, progress]);

  useEffect(() => {
    const pending = timers.current;
    return () => {
      progress.stop();
      cam.stop();
      pending.forEach(clearTimeout);
      pending.clear();
    };
  }, [progress, cam]);

  const play = (from: number, rate: 1 | 2) => {
    const perDay = Math.max(DAY_SECONDS, SHORTEST_REPLAY / Math.max(n, 1));
    progress.jump(from);
    setPlaying(true);
    animate(progress, n, { duration: ((n - from) * perDay) / rate, ease: "linear" });
  };

  const togglePlay = () => {
    const at = progress.get();
    if (playing) {
      // Pause at the end of the day in progress, so the ranks and gaps on screen match the sleds.
      progress.stop();
      animate(progress, Math.min(n, Math.ceil(at - 1e-6)), { duration: 0.18, ease: "easeOut" });
      return;
    }
    play(at >= n - 1e-6 ? 0 : at, speed);
  };

  const toggleSpeed = () => {
    const next = speed === 1 ? 2 : 1;
    setSpeed(next);
    if (playing) play(progress.get(), next);
  };

  const seek = (target: number, instant: boolean) => {
    const to = Math.max(Math.min(1, n), Math.min(n, target));
    if (instant || isCalm()) progress.jump(to);
    else animate(progress, to, { duration: 0.32, ease: [0.2, 0.8, 0.2, 1] });
  };

  const pickCamera = (next: Camera) => {
    setCamera(next);
    const to = next === "full" ? 1 : 0;
    if (isCalm()) cam.jump(to);
    else animate(cam, to, spring.glide);
  };

  const shownDay = n >= 1 ? view.days[day - 1] : null;
  const valueText = shownDay ? `Day ${day} of ${totalDays}, ${formatDayLong(shownDay)}` : "Before the start";
  const clockLine =
    phase === "finished" ? (
      "The buzzer has gone. These are the final positions."
    ) : phase === "upcoming" ? (
      `Starts ${formatDay(view.startDate)}. No finish line out there: the race ends when the clock does.`
    ) : view.daysLeft === 0 ? (
      "No finish line out there. The race ends when the clock does: tonight."
    ) : (
      <>
        No finish line out there. The race ends when the clock does: <span className="num text-[15px] text-text">{view.daysLeft}</span> {view.daysLeft === 1 ? "day" : "days"} after today.
      </>
    );

  return (
    <div className={`stack ${SIZES}`}>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        {summary}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Segmented
            label="Camera"
            value={camera}
            onChange={pickCamera}
            options={[
              { id: "pack", label: "Pack", sub: "zoomed in" },
              { id: "full", label: "Full", sub: "from zero" },
            ]}
          />
          {n >= 1 &&
            (calm ? (
              <div className="flex shrink-0 items-center gap-2 lg:gap-3">
                <Button onClick={() => seek(day - 1, true)} disabled={day <= 1} aria-label="Previous day">
                  <ChevronLeft size={18} strokeWidth={3} aria-hidden="true" />
                </Button>
                <Button onClick={() => seek(day + 1, true)} disabled={day >= n} aria-label="Next day">
                  <ChevronRight size={18} strokeWidth={3} aria-hidden="true" />
                </Button>
              </div>
            ) : (
              <div className="flex shrink-0 items-center gap-2 lg:gap-3">
                <Button tone="arcade" onClick={togglePlay} aria-label={playing ? "Pause the replay" : "Replay the season"}>
                  {playing ? <Pause size={16} strokeWidth={3} aria-hidden="true" /> : <Play size={16} strokeWidth={3} aria-hidden="true" />}
                  {/* Under 370px the pause button and the speed chip only share a row without the word. */}
                  {playing ? <span className="max-[369px]:sr-only">Pause</span> : "Replay"}
                </Button>
                {playing && (
                  <button type="button" className="chip num relative !min-h-9 !px-3 !text-[15px] after:absolute after:-inset-y-1 after:inset-x-0" onClick={toggleSpeed} aria-label={`Replay speed ${speed}x. Tap to switch to ${speed === 1 ? 2 : 1}x`}>
                    {speed}x
                  </button>
                )}
              </div>
            ))}
        </div>
      </div>

      <div className="grid gap-[var(--card-gap)] lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-9">
          <div ref={stage} className="plate overflow-hidden">
            {/* ruler */}
            <div className={`${COLS} h-8 border-b-2 border-edge bg-well`}>
              <span className="label flex items-center pl-2 !text-[10px] text-text-2 lg:pl-3">Racer</span>
              <span className="relative block overflow-hidden border-x-2 border-edge" aria-hidden="true">
                <motion.svg viewBox="0 0 12 22" className="absolute bottom-1 left-1 h-[22px] w-3 text-text" style={{ opacity: breakOpacity }} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <title>The track does not start at zero in the pack view</title>
                  <path d="M2 21L10 16L2 11L10 6L2 1" />
                </motion.svg>
                <span className={`${PLOT} inset-y-0`}>
                  {ticks.map((value) => (
                    <Tick
                      key={value}
                      value={value}
                      label={axisLabel(value, tickStep)}
                      quietNarrow={Math.round(value / tickStep) % labelEvery !== 0}
                      quietWide={Math.round(value / tickStep) % labelEveryWide !== 0}
                      frame={frame}
                    />
                  ))}
                </span>
              </span>
              <span className="label flex items-center justify-end pr-2 !text-[10px] text-text-2 lg:pr-3">Gap</span>
            </div>

            {/* lanes */}
            <div className="relative">
              <div className={`${COLS} pointer-events-none absolute inset-0`} aria-hidden="true">
                <span />
                <span className="relative block overflow-hidden border-x-2 border-edge">
                  {order.map((_, slot) => (
                    <span key={slot} className={`absolute inset-x-0 block h-[var(--lane-h)] ${slot % 2 ? "bg-frost/40" : ""}`} style={{ top: `calc(var(--lane-h) * ${slot})` }}>
                      <span className="absolute inset-x-0 top-1/2 block border-t-2 border-dashed border-line" />
                    </span>
                  ))}
                  <span className={`${PLOT} inset-y-0`}>
                    {GATES.map((gate) => (
                      <Gate key={gate} value={gate} frame={frame} quiet={camera === "full" && gate % 500_000 !== 0} />
                    ))}
                  </span>
                </span>
                <span />
              </div>

              <ol className="relative">
                {order.map((index, slot) => {
                  const racer = racers[index];
                  const aheadIndex = slot > 0 ? order[slot - 1] : null;
                  return (
                    <Lane
                      key={racer.id}
                      racer={racer}
                      index={index}
                      slot={slot}
                      gap={aheadIndex === null ? null : Math.max(0, settled.values[aheadIndex] - settled.values[index])}
                      aheadName={aheadIndex === null ? null : racers[aheadIndex].name}
                      gaining={settled.values[index] > settled.ghosts[index]}
                      started={started}
                      selected={racer.id === selectedId}
                      still={calm}
                      frame={frame}
                      intro={intro}
                      onSelect={select}
                    />
                  );
                })}
              </ol>

              <div className={`${COLS} pointer-events-none absolute inset-0`} aria-hidden="true">
                <span />
                <span className="relative block overflow-x-clip border-x-2 border-transparent">
                  <span className={`${PLOT} inset-y-0`}>
                    {GATES.map((gate) => (
                      <GateLabel key={gate} value={gate} frame={frame} quiet={camera === "full"} />
                    ))}
                  </span>
                  <span className={`${PLOT} top-0 h-[var(--lane-h)]`}>
                    <motion.span style={{ x: paisaX }} className="absolute inset-0 block">
                      <span className="absolute bottom-0 left-[var(--paisa-x)] block">
                        <Paisa mood={view.paisaMood} act={view.act} size={40} walking={phase === "live"} flag />
                      </span>
                    </motion.span>
                  </span>
                  <AnimatePresence>
                    {bursts.map((burst) => (
                      <span key={burst.key} className={`${PLOT} h-0`} style={{ top: `calc(var(--lane-h) * ${burst.boundary})`, transform: `translateX(${burst.at})` }}>
                        <motion.span
                          className="sticker face-pow absolute left-0 top-0 !rounded-lg !border-2 !px-1.5 !py-[3px] text-[10px] lg:text-[12px]"
                          style={{ x: "-12%", y: "-50%" }}
                          initial={{ scale: 0, rotate: -8, opacity: 0 }}
                          animate={{ scale: 1, rotate: 0, opacity: 1 }}
                          exit={{ scale: 0.6, opacity: 0 }}
                          transition={spring.bouncy}
                        >
                          Overtake
                        </motion.span>
                      </span>
                    ))}
                  </AnimatePresence>
                </span>
                <span />
              </div>
            </div>

            {/* the clock */}
            <div className="border-t-[3px] border-edge px-3 pb-3 pt-2.5 lg:px-4">
              <div className="flex items-center justify-between gap-3">
                <p className="flex min-w-0 items-baseline gap-1.5">
                  {shownDay ? (
                    <>
                      <span className="label">Day</span>
                      <span className="num num-md">{day}</span>
                      <span className="caption truncate">
                        of <span className="num text-[15px]">{totalDays}</span> · {numerals(formatDayLong(shownDay))}
                      </span>
                    </>
                  ) : (
                    <span className="label">Starts {formatDay(view.startDate)}</span>
                  )}
                </p>
                {n >= 1 && (
                  <button type="button" className="chip relative !min-h-9 !px-3 after:absolute after:-inset-y-1 after:inset-x-0" data-selected={isLive} aria-pressed={isLive} onClick={() => seek(n, false)}>
                    {phase === "finished" ? "Final" : "Live"}
                    <span className="sr-only">{isLive ? " (showing now)" : `: jump back to ${phase === "finished" ? "the final day" : "today"}`}</span>
                  </button>
                )}
              </div>
              <DayStrip weekSizes={view.weekSizes} started={n} today={phase === "live" ? n : null} day={day} valueText={valueText} onSeek={seek} />
              <p className="caption">{typeof clockLine === "string" ? numerals(clockLine) : clockLine}</p>
            </div>
          </div>
        </div>

        <aside className="hidden lg:col-span-3 lg:block" aria-label="Racer details">
          {focus && (
            <div className="plate pad sticky top-[140px]">
              <p className="label mb-3 text-text-2">{selectedId ? "Selected racer" : focus.isViewer ? "Your sled" : "Leader"}</p>
              <RacerCard racer={focus} field={racers.length} />
              {!selectedId && <p className="caption mt-3">Pick a lane to inspect another racer.</p>}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

/* ───────────────────────────── lane ───────────────────────────── */

interface LaneProps {
  racer: Racer;
  /** Position in the series arrays (the racer's current rank order). */
  index: number;
  /** Row on screen for the day being shown. */
  slot: number;
  /** Steps behind the racer one row up; null for the leader. */
  gap: number | null;
  aheadName: string | null;
  /** Gained ground on the day being shown: adds speed lines. */
  gaining: boolean;
  /** Somebody has at least one step, so the first lane really is the leader. */
  started: boolean;
  selected: boolean;
  /** Chill Mode: rows swap places instantly. */
  still: boolean;
  frame: MotionValue<Frame>;
  intro: MotionValue<number>;
  onSelect: (id: string, sheet?: boolean) => void;
}

const Lane = memo(function Lane({ racer, index, slot, gap, aheadName, gaining, started, selected, still, frame, intro, onSelect }: LaneProps) {
  // The stagger belongs to the row a lane starts in; it must not change when rows swap during a replay.
  const [delay] = useState(() => Math.min(slot, 8) * STAGGER);

  const ghostX = useTransform(() => {
    const f = frame.get();
    return pct(unit(f, f.ghosts[index] ?? 0));
  });
  const sledX = useTransform(() => {
    const f = frame.get();
    const ghost = unit(f, f.ghosts[index] ?? 0);
    const sled = unit(f, f.values[index] ?? 0);
    return pct(ghost + (sled - ghost) * dash(intro.get(), delay));
  });
  const trailX = useTransform(() => {
    const f = frame.get();
    return pct(Math.max(-0.5, unit(f, f.ghosts[index] ?? 0)));
  });
  const trailLength = useTransform(() => {
    const f = frame.get();
    const ghost = unit(f, f.ghosts[index] ?? 0);
    const sled = ghost + (unit(f, f.values[index] ?? 0) - ghost) * dash(intro.get(), delay);
    return Math.max(0, Math.min(4, sled - Math.max(-0.5, ghost)));
  });

  const rank = slot + 1;
  return (
    <motion.li layout={still ? false : "position"} transition={spring.chunky} data-player={playerNumber(racer.colorIndex)} className={`relative h-[var(--lane-h)] border-b border-line last:border-b-0 ${selected ? "z-[1]" : ""}`}>
      <button
        type="button"
        onClick={() => onSelect(racer.id, true)}
        aria-pressed={selected}
        className={`${COLS} h-full w-full text-left focus-visible:outline-offset-[-3px] ${selected ? "outline-solid outline-[3px] outline-offset-[-3px] outline-arcade" : ""}`}
      >
        <span className={`flex min-w-0 items-center gap-1 pl-1.5 pr-1 lg:gap-2.5 lg:pl-3 lg:pr-2 ${racer.isViewer ? "face-frost" : ""}`}>
          <span className="sr-only">Rank </span>
          <span className="num w-3 shrink-0 text-right text-[16px] lg:hidden">{rank}</span>
          <span className="hidden lg:inline-flex">
            <RankPlate rank={rank} money />
          </span>
          <span className="min-w-0 truncate text-[12px] font-black leading-tight tracking-tight lg:text-[15px] lg:tracking-normal">{racer.name}</span>
          {racer.isViewer && <span className="sr-only">(you)</span>}
        </span>

        <span className="relative block overflow-x-clip border-x-2 border-edge" aria-hidden="true">
          <span className={`${PLOT} inset-y-0`}>
            <motion.span style={{ x: ghostX }} className="absolute inset-0 block">
              <svg viewBox="0 0 64 40" className="absolute bottom-[3px] left-0 block w-[var(--sled)] -translate-x-1/2 overflow-visible text-text-2" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="0.5 5.5">
                <path d="M6 34H50Q60 34 60 24" />
                <rect x="8" y="20" width="42" height="8" rx="4" />
                <circle cx="28" cy="7" r="12" />
              </svg>
            </motion.span>
            <motion.span style={{ x: trailX, scaleX: trailLength, originX: 0 }} className="absolute bottom-[10px] left-0 block h-1.5 w-full bg-[var(--p)] opacity-50" />
            <motion.span style={{ x: sledX }} className="absolute inset-0 block">
              <span className="absolute bottom-[3px] left-0 flex -translate-x-1/2 lg:hidden">
                <Sled participant={racer} size={48} gaining={gaining} />
              </span>
              <span className="absolute bottom-[3px] left-0 hidden -translate-x-1/2 lg:flex">
                <Sled participant={racer} size={64} gaining={gaining} />
              </span>
            </motion.span>
          </span>
        </span>

        <span className="flex items-center justify-end pr-1 lg:pr-3">
          {!started ? (
            <span className="chip num !px-1.5 !text-[14px] !tracking-normal lg:!px-2.5 lg:!text-[15px]">
              <span aria-hidden="true">0</span>
              <span className="sr-only">no steps yet</span>
            </span>
          ) : gap === null ? (
            <span className="chip !px-1.5 !text-[10px] lg:!px-2.5 lg:!text-[12px]">Leader</span>
          ) : (
            <span className="chip num !px-1.5 !text-[14px] !tracking-normal lg:!px-2.5 lg:!text-[15px]">
              {gapText(gap)}
              <span className="sr-only"> steps behind {aheadName}</span>
            </span>
          )}
        </span>
      </button>
    </motion.li>
  );
});

/* ───────────────────────────── ruler and gates ───────────────────────────── */

function Tick({ value, label, quietNarrow, quietWide, frame }: { value: number; label: string; quietNarrow: boolean; quietWide: boolean; frame: MotionValue<Frame> }) {
  const x = useTransform(() => pct(unit(frame.get(), value)));
  const opacity = useTransform(() => {
    const at = unit(frame.get(), value);
    return at >= -0.02 && at <= 1.02 ? 1 : 0;
  });
  return (
    <motion.span style={{ x, opacity }} className="absolute inset-0 block">
      <span className="absolute bottom-0 left-0 block h-1.5 w-0.5 -translate-x-1/2 bg-edge" />
      {/* On phones most labels step aside so the rest stay readable. */}
      <span className={`num num-sm absolute left-0 top-1 block -translate-x-1/2 whitespace-nowrap text-text-2 ${quietNarrow ? "max-[390px]:hidden" : ""} ${quietWide ? "min-[390px]:max-sm:hidden" : ""}`}>{label}</span>
    </motion.span>
  );
}

/** Where a lakh gate sits, and whether it is near enough to the visible track to draw. Off-screen gates stay mounted but hidden. */
function useGate(value: number, frame: MotionValue<Frame>, from = -0.4, to = 1.7) {
  const x = useTransform(() => pct(unit(frame.get(), value)));
  const opacity = useTransform(() => {
    const at = unit(frame.get(), value);
    return at > from && at < to ? 1 : 0;
  });
  return { x, opacity };
}

/** A checkered gate across every lane at a lakh milestone. Sits behind the sleds. */
function Gate({ value, frame, quiet }: { value: number; frame: MotionValue<Frame>; quiet: boolean }) {
  return (
    <motion.span style={useGate(value, frame)} className={`absolute inset-0 block ${quiet ? "max-sm:hidden" : ""}`}>
      <span className="tx-checker absolute inset-y-0 left-0 block w-3 -translate-x-1/2 border-x-2 border-ink" />
    </motion.span>
  );
}

/**
 * The gate's name, on a plain chip in front of the sleds so it is never hidden by one.
 * It shows only while the gate is on the plotted stretch: a chip half cut by the track's edge reads as another number.
 * On phones it hangs across the track's bottom border, clear of the last sled.
 */
function GateLabel({ value, frame, quiet }: { value: number; frame: MotionValue<Frame>; quiet: boolean }) {
  return (
    <motion.span style={useGate(value, frame, 0, 1.03)} className={`absolute inset-0 block ${quiet ? "max-sm:hidden" : ""}`}>
      <span className="chip num absolute bottom-0.5 left-0 -translate-x-1/2 !min-h-0 !px-1.5 !py-0 !text-[13px] !tracking-normal max-lg:translate-y-[55%]">{gateLabel(value)}</span>
    </motion.span>
  );
}
