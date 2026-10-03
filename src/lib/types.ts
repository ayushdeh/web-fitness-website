/** Where a number came from. Shown next to every entry so the table stays auditable. */
export type Source =
  /** iPhone: Health Auto Export or the Shortcut, reading Apple Health. */
  | "apple-health"
  /** Android: HC Webhook reading Health Connect. */
  | "health-connect"
  /** Pulled by the server from the Google Health API (Fitbit, Pixel Watch, phone tracking). */
  | "google-health"
  /** Pulled by the server from the WHOOP API (the band's own step count). */
  | "whoop"
  /** A personal script posting Garmin Connect totals. */
  | "garmin"
  /** Typed in by the participant. */
  | "manual"
  /** Set by the organiser after checking proof. */
  | "admin";

export type WorkoutType =
  | "run"
  | "walk"
  | "hike"
  | "ride"
  | "strength"
  | "yoga"
  | "swim"
  | "sport"
  | "other";

export interface Participant {
  /** URL-safe slug, e.g. "ayush". */
  id: string;
  name: string;
  /** Index into the identity palette (0–11): fixes both their colour and their sticker shape. */
  colorIndex: number;
  /** The single device or app this person declared as their step source. */
  device: string;
  /** One-line trash-talk bio. */
  tagline: string;
}

export interface DayEntry {
  participantId: string;
  /** IST calendar day, YYYY-MM-DD. */
  day: string;
  steps: number;
  distanceKm: number | null;
  activeMinutes: number | null;
  calories: number | null;
  source: Source;
  /** The organiser has checked this day against a screenshot of the source app. */
  verified: boolean;
  /** ISO instant of the last write. */
  updatedAt: string;
}

export interface Workout {
  id: string;
  participantId: string;
  type: WorkoutType;
  name: string;
  /** ISO instant the workout started. */
  startedAt: string;
  /** IST calendar day the workout started on. */
  day: string;
  durationMin: number;
  distanceKm: number | null;
  elevationM: number | null;
  calories: number | null;
  source: Source;
}

/** Everything the pages need, loaded in one go. */
export interface Dataset {
  participants: Participant[];
  days: DayEntry[];
  workouts: Workout[];
  /** True when the site is running on generated sample data (no database configured). */
  demo: boolean;
  /** The instant the dataset is "as of" (real now, or the demo time-machine value). */
  nowMs: number;
}
