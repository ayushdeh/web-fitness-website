import { compactSteps, formatSteps } from "@/lib/format";

import { N, Numerals } from "./bits";
import { MEDAL_LABEL, MEDAL_PLACE, type WeekBar } from "./types";

interface WeekBarsProps {
  /** Fourteen weeks, in order. */
  weeks: WeekBar[];
  /** `playerNumber(colorIndex)`: the bars are drawn in the player's colour. */
  playerNumber: number;
  /** Steps for a full seven-day week at the daily goal (70,000), drawn as a dashed line. */
  weekGoal: number;
}

const H = 224;
const TOP = 28;
const BOTTOM = 26;
const PLOT = H - TOP - BOTTOM;
const BASE = TOP + PLOT;
const SLOT = 100 / 14;
const BAR = SLOT * 0.58;

/**
 * Steps per competition week in the player's colour, with a numbered chip above any week
 * that earned a Week Cup medal. Drawn with percentage x positions, so it needs no measuring
 * and renders fully on the server.
 */
export function WeekBars({ weeks, playerNumber, weekGoal }: WeekBarsProps) {
  const peak = Math.max(weekGoal, ...weeks.map((w) => w.steps));
  const stepY = peak > weekGoal * 3 ? weekGoal : weekGoal / 2;
  const yMax = Math.ceil(peak / stepY) * stepY;
  const ticks = Array.from({ length: Math.round(yMax / stepY) }, (_, i) => (i + 1) * stepY);
  const y = (value: number) => TOP + PLOT * (1 - Math.min(value, yMax) / yMax);

  const begun = weeks.filter((w) => w.status !== "upcoming");
  const best = begun.reduce<WeekBar | null>((top, w) => (w.steps > 0 && (!top || w.steps > top.steps) ? w : top), null);
  const medals = weeks.filter((w) => w.medal);
  const summary = begun.length
    ? `Steps per week. ${begun.map((w) => `Week ${w.week}${w.status === "live" ? " so far" : ""}: ${formatSteps(w.steps)}${w.medal ? `, ${MEDAL_LABEL[w.medal]} medal` : ""}`).join(". ")}.`
    : "Steps per week. No week has started yet.";

  return (
    <div className="stack !gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="name">Week by week</h3>
        <p className="caption">
          {best ? (
            <>
              Best: week <N>{best.week}</N> with <N>{formatSteps(best.steps)}</N>
            </>
          ) : (
            "No week on the board yet"
          )}
        </p>
      </div>

      <div className="flex" data-player={playerNumber}>
        <div className="relative w-10 shrink-0" style={{ height: H }} aria-hidden="true">
          {ticks.map((tick) => (
            <span key={tick} className="num num-sm absolute right-1.5 -translate-y-1/2 text-text-2" style={{ top: y(tick) }}>
              {compactSteps(tick)}
            </span>
          ))}
        </div>
        <svg width="100%" height={H} className="block min-w-0 flex-1 overflow-visible" role="img" aria-label={summary}>
          {ticks.map((tick) => (tick === weekGoal ? null : <line key={tick} x1="0" x2="100%" y1={y(tick)} y2={y(tick)} stroke="var(--color-line)" strokeWidth="1.5" />))}
          <line x1="0" x2="100%" y1={y(weekGoal)} y2={y(weekGoal)} stroke="var(--color-edge)" strokeWidth="2" strokeDasharray="6 5" />
          <line x1="0" x2="100%" y1={BASE} y2={BASE} stroke="var(--color-edge)" strokeWidth="2" />

          {weeks.map((w, i) => {
            const left = i * SLOT + (SLOT - BAR) / 2;
            const centre = `${(i + 0.5) * SLOT}%`;
            const top = w.steps > 0 ? Math.min(y(w.steps), BASE - 4) : BASE - 4;
            return (
              <g key={w.week}>
                {/* A week still to come, or the current week before its first step: a dashed placeholder, not a bar. */}
                {w.status === "upcoming" || (w.status === "live" && w.steps === 0) ? (
                  <line
                    x1={`${left}%`}
                    x2={`${left + BAR}%`}
                    y1={BASE - 6}
                    y2={BASE - 6}
                    stroke={w.status === "upcoming" ? "var(--color-text-2)" : "var(--color-edge)"}
                    strokeWidth="2"
                    strokeDasharray="3 3"
                    opacity={w.status === "upcoming" ? 0.6 : 1}
                  />
                ) : (
                  <rect
                    x={`${left}%`}
                    y={top}
                    width={`${BAR}%`}
                    height={BASE - top}
                    rx="3"
                    fill={w.steps > 0 ? "var(--p)" : "none"}
                    stroke="var(--color-edge)"
                    strokeWidth="3"
                    strokeDasharray={w.status === "live" ? "5 3" : undefined}
                  />
                )}
                {w.medal && (
                  <svg x={centre} y={top - 23} overflow="visible">
                    {/* 17px across (14px under 360px), so chips on neighbouring weeks never overlap on a phone */}
                    <circle cx="0" cy="9" r="7.5" className="max-[360px]:hidden" fill="var(--color-grape-deep)" stroke="var(--color-edge)" strokeWidth="2" />
                    <circle cx="0" cy="9" r="6" className="min-[360px]:hidden" fill="var(--color-grape-deep)" stroke="var(--color-edge)" strokeWidth="2" />
                    <text x="0" y="9.5" textAnchor="middle" dominantBaseline="central" className="num fill-paper text-[15px] max-[360px]:text-[12px]">
                      {MEDAL_PLACE[w.medal]}
                    </text>
                  </svg>
                )}
                <text x={centre} y={H - 5} textAnchor="middle" className={`num num-sm max-[360px]:text-[11px] ${w.status === "live" ? "fill-text" : "fill-text-2"}`}>
                  {w.week}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <ul className="caption flex flex-wrap items-center gap-x-4 gap-y-1.5" aria-label="Legend">
        <li className="flex items-center gap-1.5">
          <svg width="22" height="8" aria-hidden="true">
            <line x1="1" x2="21" y1="4" y2="4" stroke="var(--color-edge)" strokeWidth="2" strokeDasharray="6 5" />
          </svg>
          <span>
            <N>{formatSteps(weekGoal)}</N>: seven days at goal
          </span>
        </li>
        <li className="flex items-center gap-1.5">
          <span className="num inline-flex h-5 w-5 items-center justify-center rounded-full border-2 border-edge bg-grape-deep text-[15px] text-paper" aria-hidden="true">
            1
          </span>
          Week Cup podium place (for fun)
        </li>
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-3.5 w-3 rounded-[3px] border-2 border-dashed border-edge" aria-hidden="true" />
          This week, still counting
        </li>
      </ul>
      <p className="caption">
        <Numerals text={`Weeks run Monday to Sunday. Weeks 1 and 14 are four days long${medals.length ? "" : "; medals appear here once a Week Cup is decided"}.`} />
      </p>
    </div>
  );
}
