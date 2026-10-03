import { competitionDays, dayNumber, formatDay, formatDayLong, istClock, weekNumber, weekday } from "@/lib/dates";
import { WORKOUT_ICON, WORKOUT_LABEL, type PlayerGame, type Season } from "@/lib/game";
import type { League, PlayerStats } from "@/lib/league";
import type { DayEntry } from "@/lib/types";

import type { ChartDay, DayState, HeatDay, WeekBar, WorkoutView } from "./types";

/* Builds the profile page's view models on the server. Pure functions of the season. */

/** Days that have fully ended in IST. Crowns, ledgers and averages are judged on these only. */
export function closedDays(league: League): number {
  return league.phase === "live" ? league.days.length - 1 : league.days.length;
}

/** All 92 days for one player: what was logged, where it came from, and what it won. */
export function buildHeatDays(league: League, player: PlayerStats, game: PlayerGame, entries: DayEntry[]): HeatDay[] {
  const id = player.participant.id;
  const byDay = new Map(entries.filter((e) => e.participantId === id).map((e) => [e.day, e]));
  const flagged = new Set(player.flaggedDays);
  const started = league.days.length;
  const live = league.phase === "live";

  return competitionDays().map((day, i) => {
    const entry = i < started ? byDay.get(day) : undefined;
    const steps = entry?.steps ?? 0;
    const today = live && i === started - 1;
    const state: DayState = i >= started ? "future" : steps > 0 ? "played" : today ? "pending" : "missed";
    return {
      day,
      n: dayNumber(day),
      label: formatDayLong(day),
      week: weekNumber(day),
      weekday: (weekday(day) + 6) % 7,
      state,
      today,
      steps,
      km: entry?.distanceKm ?? null,
      minutes: entry?.activeMinutes ?? null,
      kcal: entry?.calories ?? null,
      source: entry?.source ?? null,
      verified: entry?.verified ?? false,
      won: game.crownDays[i] ?? false,
      flagged: flagged.has(day),
      workouts: player.workouts
        .filter((w) => w.day === day)
        .sort((a, b) => a.startedAt.localeCompare(b.startedAt))
        .map((w) => ({ id: w.id, name: w.name, typeLabel: WORKOUT_LABEL[w.type], icon: WORKOUT_ICON[w.type], durationMin: w.durationMin, distanceKm: w.distanceKm })),
    };
  });
}

/** The same 92 days, slimmed down for the bar chart, with the trailing 7-day mean of closed days. */
export function buildChartDays(league: League, heat: HeatDay[]): ChartDay[] {
  const closed = closedDays(league);
  return heat.map((d, i) => {
    let mean: number | null = null;
    if (i < closed) {
      const window = heat.slice(Math.max(0, i - 6), i + 1);
      mean = Math.round(window.reduce((sum, w) => sum + w.steps, 0) / window.length);
    }
    return { label: formatDay(d.day), long: d.label, steps: d.steps, state: d.state, today: d.today, won: d.won, mean };
  });
}

/** Fourteen weeks of totals, with the Week Cup medal for weeks that have been decided. */
export function buildWeekBars(season: Season, player: PlayerStats): WeekBar[] {
  const id = player.participant.id;
  return season.league.weeks.map((week) => {
    const cup = season.cups[week.week - 1];
    const medal = cup && cup.status === "done" ? (cup.rows.find((r) => r.participantId === id)?.medal ?? null) : null;
    const [from, to] = [formatDay(week.start), formatDay(week.end)];
    // "5 – 11 Oct" inside one month, "26 Oct – 1 Nov" across two.
    const sameMonth = from.split(" ")[1] === to.split(" ")[1];
    return {
      week: week.week,
      range: sameMonth ? `${from.split(" ")[0]} – ${to}` : `${from} – ${to}`,
      steps: player.weekTotals[week.week - 1] ?? 0,
      status: week.status,
      medal,
    };
  });
}

function clockLabel(iso: string): string {
  const { hour, minute } = istClock(new Date(iso));
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h}:${String(minute).padStart(2, "0")} ${hour < 12 ? "am" : "pm"}`;
}

/** Workouts, newest first, ready for the log. */
export function buildWorkouts(player: PlayerStats): WorkoutView[] {
  return player.workouts.map((w) => ({
    id: w.id,
    type: w.type,
    typeLabel: WORKOUT_LABEL[w.type],
    icon: WORKOUT_ICON[w.type],
    name: w.name,
    durationMin: w.durationMin,
    distanceKm: w.distanceKm,
    elevationM: w.elevationM,
    calories: w.calories,
    day: formatDayLong(w.day),
    time: clockLabel(w.startedAt),
    week: weekNumber(w.day),
    source: w.source,
  }));
}
