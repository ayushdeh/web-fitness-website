import { COMPETITION } from "./config";
import { addDays, diffDays, eachDay, istClock, istDayStartMs, weekday } from "./dates";
import type { Dataset, DayEntry, Participant, Source, Workout, WorkoutType } from "./types";

/**
 * Sample league used until a database is connected. Everything is generated
 * from a seeded PRNG, so the same instant always produces the same numbers and
 * today's totals tick upward through the day like a real sync would.
 */

interface Habit {
  type: WorkoutType;
  names: string[];
  /** Weekdays it tends to happen on (0 = Sunday). */
  weekdays: number[];
  chance: number;
  minutes: [number, number];
  /** Average speed; null for workouts with no distance. */
  kmh: number | null;
  /** Usual IST start hour. */
  hour: number;
}

interface Profile {
  participant: Participant;
  source: Source;
  /** Typical weekday steps before workouts. */
  base: number;
  /** 0–1: how much days swing around the base. */
  spread: number;
  weekend: number;
  /** Fractional drift across the season (+0.4 = ends 40% above where it started). */
  trend: number;
  restChance: number;
  bigChance: number;
  bigBoost: number;
  /** Fraction of the day at which they start moving (0.25 = 6am). */
  wake: number;
  /** Hours between syncs; controls how stale "today" looks. */
  syncEveryHours: number;
  habits: Habit[];
}

const PROFILES: Profile[] = [
  {
    participant: { id: "ayush", name: "Ayush", colorIndex: 0, device: "Apple Watch", tagline: "Organiser. Suspiciously well-rested." },
    source: "apple-health",
    base: 11400, spread: 0.2, weekend: 1.12, trend: 0.08, restChance: 0.05, bigChance: 0.05, bigBoost: 1.7, wake: 0.26, syncEveryHours: 1,
    habits: [
      { type: "walk", names: ["Morning loop", "Lake walk", "Podcast walk"], weekdays: [1, 2, 3, 4, 5, 6], chance: 0.55, minutes: [35, 60], kmh: 5.6, hour: 7 },
      { type: "strength", names: ["Push day", "Pull day", "Leg day"], weekdays: [1, 3, 5], chance: 0.6, minutes: [45, 70], kmh: null, hour: 19 },
    ],
  },
  {
    participant: { id: "kabir", name: "Kabir", colorIndex: 1, device: "Garmin Forerunner", tagline: "Runs first, asks questions never." },
    source: "garmin",
    base: 10600, spread: 0.3, weekend: 1.25, trend: 0.05, restChance: 0.1, bigChance: 0.08, bigBoost: 1.5, wake: 0.22, syncEveryHours: 2,
    habits: [
      { type: "run", names: ["Easy run", "Tempo run", "Intervals"], weekdays: [2, 4, 6], chance: 0.8, minutes: [35, 60], kmh: 10.4, hour: 6 },
      { type: "run", names: ["Sunday long run"], weekdays: [0], chance: 0.85, minutes: [85, 130], kmh: 9.6, hour: 6 },
    ],
  },
  {
    participant: { id: "rhea", name: "Rhea", colorIndex: 2, device: "Apple Watch", tagline: "Has not missed 10k since the Jurassic." },
    source: "apple-health",
    base: 12300, spread: 0.1, weekend: 1.02, trend: 0.02, restChance: 0.0, bigChance: 0.03, bigBoost: 1.5, wake: 0.25, syncEveryHours: 1,
    habits: [
      { type: "walk", names: ["Evening walk", "Colony laps", "Walk & talk"], weekdays: [0, 1, 2, 3, 4, 5, 6], chance: 0.7, minutes: [40, 65], kmh: 5.8, hour: 18 },
      { type: "yoga", names: ["Morning yoga", "Stretch flow"], weekdays: [2, 4, 6], chance: 0.55, minutes: [30, 45], kmh: null, hour: 7 },
    ],
  },
  {
    participant: { id: "arjun", name: "Arjun", colorIndex: 3, device: "Pixel Watch", tagline: "Weekday desk potato, weekend mountain goat." },
    source: "health-connect",
    base: 7300, spread: 0.22, weekend: 2.35, trend: 0.0, restChance: 0.12, bigChance: 0.04, bigBoost: 1.5, wake: 0.3, syncEveryHours: 3,
    habits: [
      { type: "hike", names: ["Nandi Hills hike", "Trail day", "Sunrise trek"], weekdays: [0, 6], chance: 0.5, minutes: [120, 240], kmh: 4.1, hour: 6 },
      { type: "sport", names: ["Football 5-a-side", "Badminton"], weekdays: [3, 6], chance: 0.5, minutes: [50, 80], kmh: null, hour: 20 },
    ],
  },
  {
    participant: { id: "meera", name: "Meera", colorIndex: 4, device: "Fitbit Charge", tagline: "Started slow. Check the trend line." },
    source: "google-health",
    base: 9900, spread: 0.18, weekend: 1.08, trend: 0.55, restChance: 0.06, bigChance: 0.05, bigBoost: 1.6, wake: 0.27, syncEveryHours: 2,
    habits: [
      { type: "walk", names: ["Sunrise walk", "Park loops"], weekdays: [1, 2, 3, 4, 5], chance: 0.6, minutes: [30, 55], kmh: 5.5, hour: 6 },
      { type: "yoga", names: ["Vinyasa", "Yin yoga"], weekdays: [0, 3], chance: 0.6, minutes: [45, 60], kmh: null, hour: 8 },
    ],
  },
  {
    participant: { id: "dev", name: "Dev", colorIndex: 5, device: "Phone only (Android)", tagline: "Peaked in week one. Allegedly rebuilding." },
    source: "health-connect",
    base: 11000, spread: 0.26, weekend: 0.9, trend: -0.4, restChance: 0.14, bigChance: 0.05, bigBoost: 1.6, wake: 0.33, syncEveryHours: 4,
    habits: [
      { type: "strength", names: ["Chest & tris", "Back & bis", "Legs (skipped?)"], weekdays: [1, 2, 4, 5], chance: 0.6, minutes: [50, 80], kmh: null, hour: 20 },
      { type: "run", names: ["Treadmill 5k"], weekdays: [3], chance: 0.4, minutes: [28, 36], kmh: 9.2, hour: 20 },
    ],
  },
  {
    participant: { id: "zoya", name: "Zoya", colorIndex: 6, device: "Garmin Venu", tagline: "Cycles everywhere. Steps disagree." },
    source: "garmin",
    base: 9300, spread: 0.2, weekend: 1.15, trend: 0.1, restChance: 0.07, bigChance: 0.05, bigBoost: 1.6, wake: 0.24, syncEveryHours: 2,
    habits: [
      { type: "ride", names: ["Morning ride", "Commute", "Airport road loop"], weekdays: [1, 3, 5, 0], chance: 0.65, minutes: [45, 110], kmh: 23, hour: 6 },
      { type: "swim", names: ["Pool laps"], weekdays: [2, 6], chance: 0.4, minutes: [30, 45], kmh: 2.2, hour: 7 },
    ],
  },
  {
    participant: { id: "tara", name: "Tara", colorIndex: 7, device: "iPhone", tagline: "11pm panic-walker. It works, somehow." },
    source: "apple-health",
    base: 8600, spread: 0.38, weekend: 1.1, trend: 0.12, restChance: 0.12, bigChance: 0.1, bigBoost: 1.9, wake: 0.38, syncEveryHours: 3,
    habits: [
      { type: "walk", names: ["Late-night laps", "Terrace walk", "Panic walk"], weekdays: [0, 1, 2, 3, 4, 5, 6], chance: 0.45, minutes: [30, 80], kmh: 5.4, hour: 22 },
      { type: "sport", names: ["Zumba", "Dance class"], weekdays: [2, 5], chance: 0.5, minutes: [45, 60], kmh: null, hour: 19 },
    ],
  },
];

export const DEMO_PARTICIPANTS: Participant[] = PROFILES.map((p) => p.participant);

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STEPS_PER_KM: Partial<Record<WorkoutType, number>> = { run: 1150, walk: 1330, hike: 1420 };
const KCAL_PER_MIN: Record<WorkoutType, number> = {
  run: 11, walk: 5, hike: 7.5, ride: 8.5, strength: 6.5, yoga: 3.5, swim: 9, sport: 8, other: 5,
};

interface FullDay {
  steps: number;
  workouts: Workout[];
}

/** The complete day as it will look once it is over. */
function fullDay(profile: Profile, day: string): FullDay {
  const index = diffDays(day, COMPETITION.startDate);
  const span = diffDays(COMPETITION.endDate, COMPETITION.startDate);
  const rand = mulberry32(hash(`${profile.participant.id}:${day}`));
  const wd = weekday(day);

  let steps = profile.base * (1 + profile.trend * (index / span - 0.5));
  if (wd === 0 || wd === 6) steps *= profile.weekend;
  const bell = (rand() + rand() + rand()) / 1.5 - 1;
  steps *= 1 + profile.spread * 1.4 * bell;
  if (rand() < profile.restChance) steps *= 0.32 + rand() * 0.2;
  else if (rand() < profile.bigChance) steps *= profile.bigBoost + rand() * 0.4;

  const workouts: Workout[] = [];
  profile.habits.forEach((habit, h) => {
    if (!habit.weekdays.includes(wd) || rand() >= habit.chance) return;
    const durationMin = Math.round(habit.minutes[0] + rand() * (habit.minutes[1] - habit.minutes[0]));
    const distanceKm = habit.kmh ? Math.round(((habit.kmh * (0.9 + rand() * 0.2) * durationMin) / 60) * 10) / 10 : null;
    const startMinute = habit.hour * 60 + Math.floor(rand() * 50);
    const perKm = STEPS_PER_KM[habit.type];
    if (perKm && distanceKm) steps += distanceKm * perKm * 0.55; // part of it would have been walked anyway
    workouts.push({
      id: `demo-${profile.participant.id}-${day}-${h}`,
      participantId: profile.participant.id,
      type: habit.type,
      name: habit.names[Math.floor(rand() * habit.names.length)],
      startedAt: new Date(istDayStartMs(day) + startMinute * 60_000).toISOString(),
      day,
      durationMin,
      distanceKm,
      elevationM: habit.type === "hike" ? Math.round(220 + rand() * 480) : habit.type === "ride" || habit.type === "run" ? Math.round(20 + rand() * 140) : null,
      calories: Math.round(KCAL_PER_MIN[habit.type] * durationMin * (0.9 + rand() * 0.2)),
      source: profile.source,
    });
  });

  return { steps: Math.max(900, Math.round(steps)), workouts };
}

/** Share of a day's steps already walked at `fraction` of the day (0–1). */
function progress(profile: Profile, fraction: number): number {
  const t = Math.min(1, Math.max(0, (fraction - profile.wake) / (0.95 - profile.wake)));
  return Math.pow(t, 0.9);
}

function entryFor(profile: Profile, day: string, steps: number, workouts: Workout[], updatedAtMs: number): DayEntry {
  const workoutMinutes = workouts.reduce((sum, w) => sum + w.durationMin, 0);
  const workoutKcal = workouts.reduce((sum, w) => sum + (w.calories ?? 0), 0);
  const strideKm = 0.00071 + (hash(profile.participant.id) % 9) / 100_000;
  return {
    participantId: profile.participant.id,
    day,
    steps,
    distanceKm: Math.round(steps * strideKm * 10) / 10,
    activeMinutes: Math.round(steps / 135 + workoutMinutes * 0.6),
    calories: Math.round(steps * 0.038 + workoutKcal * 0.5),
    source: profile.source,
    verified: false, // set once the whole season is generated
    updatedAt: new Date(updatedAtMs).toISOString(),
  };
}

export function demoDataset(nowMs: number): Dataset {
  const clock = istClock(nowMs);
  const lastDay = clock.day > COMPETITION.endDate ? COMPETITION.endDate : clock.day;
  const days: DayEntry[] = [];
  const workouts: Workout[] = [];

  if (lastDay >= COMPETITION.startDate) {
    for (const profile of PROFILES) {
      for (const day of eachDay(COMPETITION.startDate, lastDay)) {
        const full = fullDay(profile, day);
        if (day < clock.day) {
          // A finished day: synced a little after midnight.
          const syncedAt = istDayStartMs(addDays(day, 1)) + (20 + (hash(profile.participant.id + day) % 400)) * 60_000;
          days.push(entryFor(profile, day, full.steps, full.workouts, Math.min(syncedAt, nowMs)));
          workouts.push(...full.workouts);
        } else {
          // Today: only what had been walked by the last sync.
          const stepHours = profile.syncEveryHours;
          const syncHour = Math.floor((clock.hour + clock.minute / 60) / stepHours) * stepHours;
          const syncedAt = istDayStartMs(day) + syncHour * 3_600_000;
          const done = full.workouts.filter((w) => new Date(w.startedAt).getTime() + w.durationMin * 60_000 <= syncedAt);
          const steps = Math.round(full.steps * progress(profile, syncHour / 24));
          days.push(entryFor(profile, day, steps, done, syncedAt));
          workouts.push(...done);
        }
      }
    }
  }

  // Everything up to the most recent Sunday that has fully ended has been audited.
  const lastAudit = addDays(clock.day, -(weekday(clock.day) === 0 ? 7 : weekday(clock.day)));
  for (const entry of days) entry.verified = entry.day <= lastAudit;

  return { participants: DEMO_PARTICIPANTS, days, workouts, demo: true, nowMs };
}
