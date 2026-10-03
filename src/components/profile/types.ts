import type { Source, WorkoutType } from "@/lib/types";

/**
 * Plain, serialisable view models for the profile page. The server builds
 * these (see model.ts) and hands them to the client islands.
 */

/** played: steps logged. missed: a past day with nothing. pending: today, nothing yet. future: not started. */
export type DayState = "played" | "missed" | "pending" | "future";

export interface DayWorkout {
  id: string;
  name: string;
  /** "Run", "Strength"… */
  typeLabel: string;
  /** A lucide icon name for kit/Icon. */
  icon: string;
  durationMin: number;
  distanceKm: number | null;
}

/** One of the 92 days, as the heatmap and its day sheet show it. */
export interface HeatDay {
  /** YYYY-MM-DD in IST. */
  day: string;
  /** 1–92. */
  n: number;
  /** "Fri 23 Oct" */
  label: string;
  /** Competition week, 1–14. */
  week: number;
  /** 0 = Monday … 6 = Sunday. */
  weekday: number;
  state: DayState;
  today: boolean;
  steps: number;
  km: number | null;
  minutes: number | null;
  kcal: number | null;
  source: Source | null;
  verified: boolean;
  /** Took the day's crown (closed days only). For fun. */
  won: boolean;
  /** Above the anomaly threshold: needs proof. */
  flagged: boolean;
  workouts: DayWorkout[];
}

/** One slot of the daily bar chart. */
export interface ChartDay {
  /** "3 Oct" */
  label: string;
  /** "Sat 3 Oct" */
  long: string;
  steps: number;
  state: DayState;
  today: boolean;
  won: boolean;
  /** Mean of the last (up to) seven closed days ending here; null for today and the future. */
  mean: number | null;
}

/** One bar of the weekly chart. */
export interface WeekBar {
  week: number;
  /** "5 – 11 Oct" */
  range: string;
  steps: number;
  status: "done" | "live" | "upcoming";
  medal: "gold" | "silver" | "bronze" | null;
}

/** One recorded workout, formatted for the log. */
export interface WorkoutView {
  id: string;
  type: WorkoutType;
  /** "Run", "Strength"… */
  typeLabel: string;
  /** A lucide icon name for kit/Icon. */
  icon: string;
  name: string;
  durationMin: number;
  distanceKm: number | null;
  elevationM: number | null;
  calories: number | null;
  /** "Sat 3 Oct" */
  day: string;
  /** "6:12 am" */
  time: string;
  week: number;
  source: Source;
}

export const SOURCE_LABEL: Record<Source, string> = {
  "apple-health": "Apple Health",
  "health-connect": "Health Connect",
  "google-health": "Google Health",
  whoop: "WHOOP",
  garmin: "Garmin",
  manual: "Manual",
  admin: "Organiser",
};

export const MEDAL_LABEL = { gold: "Gold", silver: "Silver", bronze: "Bronze" } as const;
/** Podium position, shown on the medal chip so the medal never relies on colour. */
export const MEDAL_PLACE = { gold: 1, silver: 2, bronze: 3 } as const;
