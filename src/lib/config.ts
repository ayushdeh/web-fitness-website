/**
 * Competition rules in one place. Everything else derives from these values.
 * Dates are calendar days in IST (Asia/Kolkata), inclusive on both ends.
 */
export const COMPETITION = {
  name: "Winter Arc",
  season: "2026",
  startDate: "2026-10-01",
  endDate: "2026-12-31",
  timeZone: "Asia/Kolkata",
  /** IST has no daylight saving, so a fixed offset is exact. */
  utcOffsetMinutes: 330,
  buyInInr: 5000,
  /** Daily step goal used for streaks, heatmap intensity and goal rings. */
  dailyGoal: 10_000,
  /** A day above this is flagged: it needs proof (a recorded workout or an hourly screenshot). */
  anomalySteps: 35_000,
  /** A single hour above this is flagged (200 steps a minute, sustained). */
  anomalyStepsPerHour: 12_000,
  /** Hard ceiling an ingest call may write for a single day. */
  maxStepsPerDay: 100_000,
  /** Phones may update a day for this many days after it ends; after that only the organiser can. */
  lockAfterDays: 3,
  /**
   * Set-up grace: until the end of this day nothing is locked, so everyone can
   * connect their phone and backfill from 1 Oct. The lock applies from the next day.
   */
  onboardingEnds: "2026-10-11",
  /** Late wearables get until this instant (3 Jan 2027, 23:59 IST) to sync; then the books close. */
  finalSyncDeadline: "2027-01-03T18:29:59Z",
} as const;

export type Competition = typeof COMPETITION;
