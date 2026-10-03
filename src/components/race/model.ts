import type { PaisaMood } from "@/components/kit/Paisa";
import { compactSteps, formatSteps } from "@/lib/format";

/**
 * The Race page's view-model and the maths behind the Circuit. Pure and
 * serialisable: the server builds a `RaceView`, every client island reads it.
 */

export type Camera = "pack" | "full";

export interface Racer {
  id: string;
  name: string;
  colorIndex: number;
  /** Current rank: total steps, descending. */
  rank: number;
  total: number;
  /** Steps logged so far today; null when there is no live day (before the start, after the buzzer). */
  today: number | null;
  /** Mean of the last (up to) seven closed days. */
  recentAvg: number;
  /** Where this racer finishes if they hold their 7-day average (the daily goal until a day has closed). */
  projected: number;
  /** Cumulative steps at the end of each started day; the last entry is the live total. */
  cumulative: number[];
  isViewer: boolean;
  /** Steps this racer is ahead of the signed-in player (negative = behind). Null for spectators and for the viewer's own entry. */
  vsViewer: number | null;
  /** The racer directly ahead and the steps between them, while the season is live. Null for the leader. */
  chasing: { name: string; gap: number } | null;
  /** "Passes Kabir around 19 Nov." or "Not before the buzzer at this pace." */
  passLine: string;
}

export interface RaceView {
  /** In current rank order. */
  racers: Racer[];
  /** Competition days that have started, oldest first (IST "YYYY-MM-DD"). */
  days: string[];
  phase: "upcoming" | "live" | "finished";
  totalDays: number;
  /** Full days still to come after today. */
  daysLeft: number;
  startDate: string;
  /** How many days fall in each Monday-to-Sunday week of the season, e.g. [4, 7, 7, …, 4]. */
  weekSizes: number[];
  act: 1 | 2 | 3;
  paisaMood: PaisaMood;
  viewerId: string | null;
}

/** Lakh gates on the track. */
export const GATES = [100_000, 250_000, 500_000, 750_000, 1_000_000, 1_250_000, 1_500_000];

/** "1L", "2.5L", "12.5L" */
export function gateLabel(steps: number): string {
  return `${steps / 100_000}L`;
}

/** An axis label: "25k", "1.5L", "-50k". Exact digits only when the ticks are closer than a hundred steps. */
export function axisLabel(value: number, step: number): string {
  const size = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (step < 100) return formatSteps(value);
  if (size >= 100_000) return `${sign}${Number((size / 100_000).toFixed(2))}L`;
  if (size >= 1000) return `${sign}${Number((size / 1000).toFixed(1))}k`;
  return `${sign}${size}`;
}

/** A gap for a narrow column: exact below one lakh, compact above. */
export function gapText(steps: number): string {
  return steps >= 100_000 ? compactSteps(steps) : formatSteps(steps);
}

/** Each racer's cumulative steps with a leading zero, so index d means "after d days". */
export function seriesOf(racers: Pick<Racer, "cumulative">[]): number[][] {
  return racers.map((racer) => [0, ...racer.cumulative]);
}

/** A racer's cumulative steps at a fractional day `p` (0 = the start line). */
export function valueAt(series: number[], p: number): number {
  const last = series.length - 1;
  if (p <= 0) return series[0];
  if (p >= last) return series[last];
  const k = Math.floor(p);
  return series[k] + (series[k + 1] - series[k]) * (p - k);
}

/**
 * The stretch of track on screen.
 * PACK frames the field: [min - 5% of span, max + 12% of span], or [max - 5,000, max + 1,000] when everyone is level.
 * FULL starts at zero: [0, max × 1.12]. `camera` blends from PACK (0) to FULL (1).
 */
export function domainOf(values: number[], camera: number): [number, number] {
  let min = Infinity;
  let max = -Infinity;
  for (const value of values) {
    if (value < min) min = value;
    if (value > max) max = value;
  }
  if (!values.length) min = max = 0;
  const span = max - min;
  const packLo = span > 0 ? min - span * 0.05 : max - 5000;
  const packHi = span > 0 ? max + span * 0.12 : max + 1000;
  const fullHi = Math.max(max * 1.12, 1000);
  return [packLo - packLo * camera, packHi + (fullHi - packHi) * camera];
}

/** Everything the track needs for one instant of the race. */
export interface Frame {
  lo: number;
  hi: number;
  /** Cumulative steps per racer, in the same order as the series. */
  values: number[];
  /** Where each racer was one day earlier. */
  ghosts: number[];
  /** Index of whoever is in front. */
  leader: number;
}

export function frameAt(series: number[][], p: number, camera: number): Frame {
  const values = series.map((s) => valueAt(s, p));
  const ghosts = series.map((s) => valueAt(s, Math.max(0, p - 1)));
  const [lo, hi] = domainOf(values, camera);
  let leader = 0;
  values.forEach((value, i) => {
    if (value > values[leader]) leader = i;
  });
  return { lo, hi, values, ghosts, leader };
}

/** A step count as a 0–1 position along the visible track. */
export function unit(frame: Pick<Frame, "lo" | "hi">, value: number): number {
  return (value - frame.lo) / (frame.hi - frame.lo);
}

/** A 0–1 position as a CSS percentage, kept within sane bounds when it is far off-screen. */
export function pct(position: number): string {
  return `${(Math.max(-1, Math.min(3, position)) * 100).toFixed(2)}%`;
}

/** Racer indices in rank order after `d` days: steps descending, then name. */
export function orderAt(series: number[][], names: string[], d: number): number[] {
  return series.map((_, i) => i).sort((a, b) => series[b][d] - series[a][d] || names[a].localeCompare(names[b]) || a - b);
}

/** Round tick values across [lo, hi]: 4 to 6 of them whenever the range allows it. */
export function niceTicks(lo: number, hi: number): number[] {
  const span = hi - lo;
  if (!(span > 0)) return [];
  const magnitude = 10 ** Math.floor(Math.log10(span / 5));
  let best: number[] = [];
  let bestScore = Infinity;
  for (const multiple of [1, 2, 2.5, 5, 10]) {
    const step = Math.max(1, multiple * magnitude);
    const ticks: number[] = [];
    for (let i = Math.ceil(lo / step); i * step <= hi && ticks.length < 24; i++) ticks.push(Math.round(i * step));
    const off = Math.abs(ticks.length - 5);
    const score = ticks.length >= 4 && ticks.length <= 6 ? off : 10 + off;
    if (score < bestScore) {
      best = ticks;
      bestScore = score;
    }
  }
  return best;
}

/** The day a fractional replay position belongs to: 0.2 is "day 1 in progress". */
export function dayOf(p: number, started: number): number {
  if (started <= 0) return 0;
  return Math.max(1, Math.min(started, Math.ceil(p - 1e-6)));
}
