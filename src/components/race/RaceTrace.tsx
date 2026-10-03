"use client";

import { useMemo, useState } from "react";

import { Segmented } from "@/components/kit/controls";
import { StickerAvatar } from "@/components/kit/StickerAvatar";
import { Empty } from "@/components/kit/ui";
import { compactSteps } from "@/lib/format";
import { initialsOf, playerNumber } from "@/lib/identity";

import { axisLabel, niceTicks, seriesOf, type RaceView } from "./model";
import { useRace } from "./RaceProvider";

/*
 * RACE TRACE. x = day, y = cumulative steps minus a reference: the field
 * average ("vs field") or the signed-in player ("vs me"). A line climbing means
 * that racer is pulling away from the reference; crossing lines are overtakes.
 *
 * The SVG is stretched to its box (non-scaling strokes keep lines crisp), and
 * every piece of text is HTML laid over it, so type never distorts.
 */

type Mode = "field" | "me";

/** Height of the plot area in px. Fixed, so end labels can be nudged apart in real pixels. */
const PLOT_H = 240;
const LABEL_GAP = 18;
/** Below this many days every day gets a dot, so a young season reads as points and short segments. */
const DOTS_UNTIL = 14;
/** Minimum width per day before the chart scrolls sideways. */
const DAY_PX = 7;

function signedCompact(value: number): string {
  return value > 0 ? `+${compactSteps(value)}` : compactSteps(value);
}

function signedAxis(value: number, step: number): string {
  return value > 0 ? `+${axisLabel(value, step)}` : axisLabel(value, step);
}

function dayStep(days: number): number {
  if (days <= 8) return 1;
  if (days <= 16) return 2;
  if (days <= 42) return 7;
  return 14;
}

export function RaceTrace({ view }: { view: RaceView }) {
  const { racers, viewerId } = view;
  const n = view.days.length;
  const { focus, select } = useRace();
  const [mode, setMode] = useState<Mode>("field");
  const viewerIndex = racers.findIndex((racer) => racer.id === viewerId);
  const active: Mode = viewerIndex >= 0 ? mode : "field";

  const chart = useMemo(() => {
    const series = seriesOf(racers);
    const count = Math.max(series.length, 1);
    const reference = Array.from({ length: n + 1 }, (_, d) => (active === "me" && viewerIndex >= 0 ? series[viewerIndex][d] : series.reduce((sum, s) => sum + s[d], 0) / count));
    const relative = series.map((s) => s.map((value, d) => value - reference[d]));

    let lo = 0;
    let hi = 0;
    for (const line of relative) {
      for (const value of line) {
        if (value < lo) lo = value;
        if (value > hi) hi = value;
      }
    }
    if (hi - lo < 1) {
      lo = -1000;
      hi = 1000;
    } else {
      const pad = (hi - lo) * 0.08;
      lo -= pad;
      hi += pad;
    }

    const x = (d: number) => (n > 0 ? (d / n) * 100 : 0);
    const y = (value: number) => ((hi - value) / (hi - lo)) * 100;
    const point = (d: number, value: number) => `${x(d).toFixed(2)} ${y(value).toFixed(2)}`;

    const lines = racers.map((racer, i) => {
      const values = relative[i];
      const dotDays = n <= DOTS_UNTIL ? values.map((_, d) => d).slice(1) : [n];
      return {
        racer,
        path: values.map((value, d) => `${d ? "L" : "M"}${point(d, value)}`).join(""),
        dots: dotDays.map((d) => `M${point(d, values[d])}h0.01`).join(""),
        end: values[n],
        endY: (y(values[n]) / 100) * PLOT_H,
      };
    });

    // End labels: start each at its line, then push neighbours apart so initials never stack.
    const placed = [...lines].sort((a, b) => a.endY - b.endY).map((line) => ({ id: line.racer.id, y: line.endY }));
    for (let i = 1; i < placed.length; i++) placed[i].y = Math.max(placed[i].y, placed[i - 1].y + LABEL_GAP);
    if (placed.length && placed[placed.length - 1].y > PLOT_H) {
      placed[placed.length - 1].y = PLOT_H;
      for (let i = placed.length - 2; i >= 0; i--) placed[i].y = Math.min(placed[i].y, placed[i + 1].y - LABEL_GAP);
    }
    const labelY = new Map(placed.map((label) => [label.id, label.y]));

    const yValues = niceTicks(lo, hi);
    const step = dayStep(n);
    const xTicks: number[] = [];
    for (let d = 0; d <= n; d += step) xTicks.push(d);

    return {
      lines,
      labelY,
      zeroY: y(0),
      yTicks: yValues.map((value) => ({ value, label: signedAxis(value, yValues.length > 1 ? yValues[1] - yValues[0] : 1000), at: y(value) })),
      xTicks: xTicks.map((d) => ({ day: d, at: x(d) })),
    };
  }, [racers, n, active, viewerIndex]);

  if (n === 0 || racers.length < 2) {
    return (
      <div className="plate pad stack">
        <h3 className="display title-sm">Race trace</h3>
        <Empty>{n === 0 ? "Nothing to trace yet. The lines start moving on day one." : "A trace needs a rival. One racer is just a walk."}</Empty>
      </div>
    );
  }

  const focusId = focus?.id ?? null;
  // The racer in focus is drawn last so their line sits on top.
  const drawOrder = [...chart.lines].sort((a, b) => Number(a.racer.id === focusId) - Number(b.racer.id === focusId));
  const stroke = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round", vectorEffect: "non-scaling-stroke" } as const;

  return (
    <div className="plate pad stack">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div>
          <h3 className="display title-sm">Race trace</h3>
          <p className="caption mt-1">{active === "me" ? "Steps ahead of you or behind you, day by day." : "Steps above or below the field average, day by day."}</p>
        </div>
        {viewerIndex >= 0 && (
          <Segmented
            label="Compare against"
            value={active}
            onChange={setMode}
            options={[
              { id: "field", label: "vs field" },
              { id: "me", label: "vs me" },
            ]}
          />
        )}
      </div>

      <div className="relative" role="img" aria-label={`Line chart of each racer's cumulative steps compared with ${active === "me" ? "you" : "the field average"}, day 1 to day ${n}. ${chart.lines.map((line) => `${line.racer.name} ${signedCompact(Math.round(line.end))}`).join(", ")}.`}>
        {/* Starts scrolled to today: a right-to-left scroller opens at its right-hand end. */}
        <div dir="rtl" className="scroller overflow-y-hidden">
          <div dir="ltr" className="shrink-0 pb-8 pl-12 pr-11 pt-3" style={{ width: `max(100%, ${n * DAY_PX + 92}px)` }}>
            <div className="relative" style={{ height: PLOT_H }}>
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
                {chart.yTicks.map((tick) => (
                  <line key={tick.value} x1="0" x2="100" y1={tick.at} y2={tick.at} stroke="var(--color-line)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
                ))}
                <line x1="0" x2="100" y1={chart.zeroY} y2={chart.zeroY} stroke="var(--color-text-2)" strokeWidth="2" strokeDasharray="6 6" vectorEffect="non-scaling-stroke" />
                {drawOrder.map((line) => (
                  <g key={line.racer.id} data-player={playerNumber(line.racer.colorIndex)} opacity={line.racer.id === focusId ? 1 : 0.35}>
                    <path d={line.path} stroke="var(--color-chart-under)" strokeWidth="5" {...stroke} />
                    <path d={line.path} stroke="var(--p)" strokeWidth="3" {...stroke} />
                    <path d={line.dots} stroke="var(--color-chart-under)" strokeWidth="9" {...stroke} />
                    <path d={line.dots} stroke="var(--p)" strokeWidth="6" {...stroke} />
                  </g>
                ))}
              </svg>

              {chart.xTicks.map((tick) => (
                <span key={tick.day} className="num num-sm absolute top-full mt-2 -translate-x-1/2 text-text-2" style={{ left: `${tick.at}%` }} aria-hidden="true">
                  {tick.day}
                </span>
              ))}

              {chart.lines.map((line) => (
                <span
                  key={line.racer.id}
                  data-player={playerNumber(line.racer.colorIndex)}
                  className={`face-player display absolute left-full ml-2 -translate-y-1/2 rounded-md border-2 border-ink px-1 text-[10px] leading-[12px] lg:leading-[14px] ${line.racer.id === focusId ? "z-[1]" : "opacity-60"}`}
                  style={{ top: chart.labelY.get(line.racer.id) }}
                  aria-hidden="true"
                >
                  {initialsOf(line.racer.name)}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* The step axis stays put while the days scroll underneath it. */}
        <div className="pointer-events-none absolute left-0 top-0 h-full w-11 border-r-2 border-line bg-card" aria-hidden="true">
          <div className="relative mt-3" style={{ height: PLOT_H }}>
            {chart.yTicks.map((tick) => (
              <span key={tick.value} className="num num-sm absolute right-1.5 -translate-y-1/2 text-text-2" style={{ top: `${tick.at}%` }}>
                {tick.label}
              </span>
            ))}
            <span className="label absolute right-1.5 top-full mt-2.5 text-text-2">Day</span>
          </div>
        </div>
      </div>

      <div className="scroller -mx-1 gap-2 px-1 py-1" role="group" aria-label="Highlight a racer">
        {racers.map((racer) => (
          <button key={racer.id} type="button" className="chip relative !min-h-9 shrink-0 !pl-1.5 after:absolute after:-inset-y-1 after:inset-x-0" data-selected={racer.id === focusId} aria-pressed={racer.id === focusId} onClick={() => select(racer.id)}>
            <span className="flex" aria-hidden="true">
              <StickerAvatar participant={racer} size={20} />
            </span>
            {racer.isViewer ? "You" : racer.name}
          </button>
        ))}
      </div>
    </div>
  );
}
