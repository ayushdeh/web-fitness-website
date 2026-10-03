"use client";

import { useId, useState } from "react";

import { numerals } from "@/components/kit/numerals";
import { StickerAvatar } from "@/components/kit/StickerAvatar";
import { Empty } from "@/components/kit/ui";
import { COMPETITION } from "@/lib/config";
import { formatDay } from "@/lib/dates";
import { formatSteps } from "@/lib/format";

import type { RaceView, Racer } from "./model";

/*
 * PACE CALCULATOR. "If I walk this much every day from here, where do I finish?"
 * The chosen racer is held at the slider's pace; everyone else keeps their
 * 7-day average. Total steps only: this is the money table, projected.
 */

const MIN_PACE = 5000;
const MAX_PACE = 30_000;
const STEP = 500;

const RANGE =
  "h-11 w-full cursor-pointer appearance-none bg-transparent " +
  "[&::-webkit-slider-runnable-track]:h-3 [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:border-2 [&::-webkit-slider-runnable-track]:border-edge [&::-webkit-slider-runnable-track]:bg-well " +
  "[&::-webkit-slider-thumb]:-mt-[11px] [&::-webkit-slider-thumb]:h-7 [&::-webkit-slider-thumb]:w-7 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-[3px] [&::-webkit-slider-thumb]:border-edge [&::-webkit-slider-thumb]:bg-pow " +
  "[&::-moz-range-track]:h-2 [&::-moz-range-track]:rounded-full [&::-moz-range-track]:border-2 [&::-moz-range-track]:border-edge [&::-moz-range-track]:bg-well " +
  "[&::-moz-range-thumb]:h-[22px] [&::-moz-range-thumb]:w-[22px] [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-[3px] [&::-moz-range-thumb]:border-edge [&::-moz-range-thumb]:bg-pow";

function snap(pace: number): number {
  return Math.max(MIN_PACE, Math.min(MAX_PACE, Math.round(pace / STEP) * STEP));
}

export function PaceCalculator({ view }: { view: RaceView }) {
  const { racers, phase, daysLeft } = view;
  const viewer = racers.find((racer) => racer.id === view.viewerId) ?? null;
  const [pickedId, setPickedId] = useState<string | null>(null);
  /** Null until the slider is touched: start from the racer's own 7-day pace. */
  const [chosenPace, setChosenPace] = useState<number | null>(null);
  const sliderId = useId();
  const pickerId = useId();

  const model = viewer ?? racers.find((racer) => racer.id === pickedId) ?? racers[0];

  if (!model || phase === "finished") {
    return (
      <div className="plate pad stack">
        <h3 className="display title-sm">Pace calculator</h3>
        <Empty>{model ? "The buzzer has gone. Nothing left to project." : "No racers to project yet."}</Empty>
      </div>
    );
  }

  const ownPace = snap(model.recentAvg > 0 ? model.recentAvg : 10_000);
  const pace = chosenPace ?? ownPace;

  /** Where a racer ends up at `perDay` from here: the full days left, plus whatever of today is still unwalked. */
  const finishAt = (racer: Racer, perDay: number) => Math.round(racer.total + perDay * daysLeft + (racer.today === null ? 0 : Math.max(0, perDay - racer.today)));

  const others = racers.filter((racer) => racer.id !== model.id);
  const table = [...others.map((racer) => ({ racer, projected: racer.projected })), { racer: model, projected: finishAt(model, pace) }].sort((a, b) => b.projected - a.projected || a.racer.name.localeCompare(b.racer.name));
  const position = table.findIndex((row) => row.racer.id === model.id) + 1;
  const mine = table[position - 1].projected;
  const rival = position === 1 ? table[1] : table[0];

  const best = others.reduce((top, racer) => Math.max(top, racer.projected), 0);
  let winPace: number | null = null;
  for (let candidate = MIN_PACE; candidate <= MAX_PACE; candidate += STEP) {
    if (finishAt(model, candidate) > best) {
      winPace = candidate;
      break;
    }
  }

  const who = viewer ? "you finish" : `${model.name} finishes`;
  const number = "num text-[20px]";

  return (
    <div className="plate pad stack">
      <div>
        <h3 className="display title-sm">Pace calculator</h3>
        <p className="caption mt-1">{numerals("Pick a daily pace. Everyone else is held at their 7-day average.")}</p>
      </div>

      {!viewer && racers.length > 1 && (
        <div>
          <label htmlFor={pickerId} className="label mb-1 block text-text-2">
            Whose pace
          </label>
          <select id={pickerId} className="field" value={model.id} onChange={(event) => setPickedId(event.target.value)}>
            {racers.map((racer) => (
              <option key={racer.id} value={racer.id}>
                {racer.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div>
        <label htmlFor={sliderId} className="label block text-text-2">
          Steps a day
        </label>
        <output htmlFor={sliderId} className="num num-xl block lg:!text-[52px]">
          {formatSteps(pace)}
        </output>
        <input id={sliderId} type="range" className={RANGE} min={MIN_PACE} max={MAX_PACE} step={STEP} value={pace} onChange={(event) => setChosenPace(Number(event.target.value))} aria-valuetext={`${formatSteps(pace)} steps a day`} />
        <div className="flex justify-between" aria-hidden="true">
          <span className="num num-sm text-text-2">{formatSteps(MIN_PACE)}</span>
          <span className="num num-sm text-text-2">{formatSteps(MAX_PACE)}</span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" className="chip relative !min-h-9 after:absolute after:-inset-y-1 after:inset-x-0" data-selected={pace === ownPace} onClick={() => setChosenPace(ownPace)}>
          7-day pace
        </button>
        <button type="button" className="chip relative !min-h-9 after:absolute after:-inset-y-1 after:inset-x-0" data-selected={pace === 10_000} onClick={() => setChosenPace(10_000)}>
          Daily goal
        </button>
        {winPace !== null && others.length > 0 && (
          <button type="button" className="chip relative !min-h-9 after:absolute after:-inset-y-1 after:inset-x-0" data-selected={pace === winPace} onClick={() => setChosenPace(winPace)}>
            Enough to win
          </button>
        )}
      </div>

      <p className="text-[17px] font-extrabold leading-snug" aria-live="polite">
        At <span className={number}>{formatSteps(pace)}</span> a day {who} <span className={number}>#{position}</span>
        {rival ? (
          <>
            , <span className={number}>{formatSteps(Math.abs(mine - rival.projected))}</span> {position === 1 ? "clear of" : "behind"} {rival.racer.isViewer ? "you" : rival.racer.name}.
          </>
        ) : (
          ". Nobody else is on the track."
        )}
      </p>
      {others.length > 0 && (
        <p className="caption">
          {winPace === null ? (
            <>
              Even <span className="num text-[15px] text-text">{formatSteps(MAX_PACE)}</span> a day does not win it unless somebody up front takes the lift.
            </>
          ) : winPace === MIN_PACE ? (
            <>
              Even <span className="num text-[15px] text-text">{formatSteps(MIN_PACE)}</span> a day finishes first, if nobody else speeds up.
            </>
          ) : (
            <>
              First place from here needs <span className="num text-[15px] text-text">{formatSteps(winPace)}</span> a day.
            </>
          )}
        </p>
      )}

      <ol className="flex flex-col gap-1.5">
        {table.map((row, i) => {
          const modelled = row.racer.id === model.id;
          return (
            <li key={row.racer.id} className={`flex items-center gap-2 rounded-[10px] border-2 px-2 py-1.5 ${modelled ? (row.racer.isViewer ? "face-frost border-ink" : "border-edge bg-well") : "border-transparent"}`}>
              <span className="num w-5 shrink-0 text-right text-[16px]">{i + 1}</span>
              <StickerAvatar participant={row.racer} size={26} />
              <span className="min-w-0 flex-1 truncate font-extrabold">
                {row.racer.isViewer ? "You" : row.racer.name}
                {modelled && !row.racer.isViewer && <span className="caption ml-1.5 max-[359px]:hidden">at this pace</span>}
              </span>
              <span className="num num-sm text-right">{formatSteps(row.projected)}</span>
            </li>
          );
        })}
      </ol>
      <p className="caption">{numerals(`Projected total steps on ${formatDay(COMPETITION.endDate)}. A projection. Go ruin it.`)}</p>
    </div>
  );
}
