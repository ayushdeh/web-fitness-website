"use client";

import { useState } from "react";

import { Reveal } from "@/components/kit/Reveal";
import { Button, Empty, IconCoin } from "@/components/kit/ui";
import { formatKm, formatMinutes } from "@/lib/format";
import type { WorkoutType } from "@/lib/types";

import { CHIP_HIT, N, Numerals, SourceTag, Swatch } from "./bits";
import type { WorkoutView } from "./types";

interface WorkoutLogProps {
  /** Newest first. */
  workouts: WorkoutView[];
  name: string;
  isYou: boolean;
}

const PAGE = 9;

/** One hue, stepped down by share: the biggest slice of the bar is the strongest. Theme-safe, no raw colours. */
function shade(index: number): string {
  const strength = [100, 70, 48, 32, 20, 12][Math.min(index, 5)];
  return `color-mix(in oklch, var(--color-arcade) ${strength}%, var(--color-card))`;
}

/** Recorded workouts: filter by type, see where the minutes went, then the cards, newest first. */
export function WorkoutLog({ workouts, name, isYou }: WorkoutLogProps) {
  const [filter, setFilter] = useState<WorkoutType | "all">("all");
  const [limit, setLimit] = useState(PAGE);

  if (workouts.length === 0) {
    return (
      <Empty
        action={
          <Button href="/sync" size="sm">
            How workouts sync
          </Button>
        }
      >
        {isYou ? "No workouts recorded yet. Walking to the fridge does not count." : `No workouts from ${name} yet. Walking to the fridge does not count.`}
      </Empty>
    );
  }

  // Types that appear, biggest share of minutes first.
  const types = [...new Set(workouts.map((w) => w.type))]
    .map((type) => {
      const mine = workouts.filter((w) => w.type === type);
      return { type, label: mine[0].typeLabel, count: mine.length, minutes: mine.reduce((sum, w) => sum + w.durationMin, 0) };
    })
    .sort((a, b) => b.minutes - a.minutes || a.label.localeCompare(b.label));
  const allMinutes = types.reduce((sum, t) => sum + t.minutes, 0);

  const list = filter === "all" ? workouts : workouts.filter((w) => w.type === filter);
  const minutes = list.reduce((sum, w) => sum + w.durationMin, 0);
  const km = list.reduce((sum, w) => sum + (w.distanceKm ?? 0), 0);
  const visible = list.slice(0, limit);

  const pick = (next: WorkoutType | "all") => {
    setFilter(next);
    setLimit(PAGE);
  };

  return (
    <div className="stack !gap-5">
      <div className="flex flex-wrap gap-x-2 gap-y-3" role="group" aria-label="Filter by workout type">
        <button type="button" className={`chip ${CHIP_HIT}`} data-selected={filter === "all"} aria-pressed={filter === "all"} onClick={() => pick("all")}>
          All <span className="num text-[15px]">{workouts.length}</span>
        </button>
        {types.map((t) => (
          <button key={t.type} type="button" className={`chip ${CHIP_HIT}`} data-selected={filter === t.type} aria-pressed={filter === t.type} onClick={() => pick(t.type)}>
            {t.label} <span className="num text-[15px]">{t.count}</span>
          </button>
        ))}
      </div>

      <div className="plate pad stack !gap-3">
        <p className="text-[15px] font-extrabold leading-snug" aria-live="polite">
          <N>{list.length}</N> {list.length === 1 ? "workout" : "workouts"}
          <span className="mx-1.5 text-text-2" aria-hidden="true">
            ·
          </span>
          <Numerals text={formatMinutes(minutes)} />
          {km > 0 && (
            <>
              <span className="mx-1.5 text-text-2" aria-hidden="true">
                ·
              </span>
              <N>{formatKm(km)}</N> km
            </>
          )}
        </p>

        <div className="flex h-6 overflow-hidden rounded-full border-2 border-edge bg-well" aria-hidden="true">
          {types.map((t, i) => (
            <span
              key={t.type}
              className={`min-w-1.5 border-edge transition-opacity ${i < types.length - 1 ? "border-r-2" : ""} ${filter !== "all" && filter !== t.type ? "opacity-30" : ""}`}
              style={{ flexGrow: t.minutes, flexBasis: 0, background: shade(i) }}
            />
          ))}
        </div>

        <ul className="caption flex flex-wrap gap-x-4 gap-y-1.5" aria-label="Minutes by type">
          {types.map((t, i) => (
            <li key={t.type} className="flex items-center gap-1.5">
              <Swatch color={shade(i)} />
              <span className="font-extrabold text-text">{t.label}</span>
              <span>
                <Numerals text={formatMinutes(t.minutes)} /> · <N>{Math.round((t.minutes / Math.max(allMinutes, 1)) * 100)}%</N>
              </span>
            </li>
          ))}
        </ul>
      </div>

      <ul className="grid gap-[var(--card-gap)] sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((w, i) => (
          <li key={w.id}>
            <Reveal index={i % PAGE} className="plate plate-sm flex h-full items-start gap-3 p-3">
              <IconCoin name={w.icon} tone="arcade" size={36} />
              <div className="min-w-0 flex-1">
                <p className="name truncate">{w.name}</p>
                <p className="caption">
                  <Numerals text={`${w.typeLabel} · ${w.day} · ${w.time}`} />
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {w.distanceKm !== null && w.distanceKm > 0 && (
                    <span className="chip">
                      <span className="num text-[15px]">{formatKm(w.distanceKm)}</span> km
                    </span>
                  )}
                  {w.elevationM !== null && w.elevationM > 0 && (
                    <span className="chip">
                      <span className="num text-[15px]">{w.elevationM}</span> m up
                    </span>
                  )}
                  <SourceTag source={w.source} />
                </div>
              </div>
              <div className="shrink-0 text-right leading-none">
                <p className="num num-md">{formatMinutes(w.durationMin)}</p>
                <p className="mt-1.5 text-text-2">
                  <span className="label">Week</span> <span className="num text-[15px]">{w.week}</span>
                </p>
              </div>
            </Reveal>
          </li>
        ))}
      </ul>

      {list.length > visible.length && (
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={() => setLimit((n) => n + PAGE * 2)}>Show more</Button>
          <p className="caption">
            Showing <N>{visible.length}</N> of <N>{list.length}</N>
          </p>
        </div>
      )}
    </div>
  );
}
