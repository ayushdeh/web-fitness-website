import { COMPETITION } from "./config";

/**
 * Calendar-day helpers. A "day" is always a `YYYY-MM-DD` string in IST; all
 * arithmetic is done on UTC midnights so it never depends on the server's zone.
 */

const DAY_MS = 86_400_000;
const OFFSET_MS = COMPETITION.utcOffsetMinutes * 60_000;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function isDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return fromMs(toMs(value)) === value;
}

export function toMs(day: string): number {
  const [y, m, d] = day.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

export function fromMs(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function addDays(day: string, n: number): string {
  return fromMs(toMs(day) + n * DAY_MS);
}

/** Whole days from `b` to `a` (positive when `a` is later). */
export function diffDays(a: string, b: string): number {
  return Math.round((toMs(a) - toMs(b)) / DAY_MS);
}

export function eachDay(start: string, end: string): string[] {
  const out: string[] = [];
  for (let ms = toMs(start); ms <= toMs(end); ms += DAY_MS) out.push(fromMs(ms));
  return out;
}

/** 0 = Sunday … 6 = Saturday. */
export function weekday(day: string): number {
  return new Date(toMs(day)).getUTCDay();
}

export function isWeekend(day: string): boolean {
  const w = weekday(day);
  return w === 0 || w === 6;
}

/** The IST calendar day an instant falls on. */
export function istDay(instant: Date | number | string): string {
  const ms = typeof instant === "number" ? instant : new Date(instant).getTime();
  return fromMs(ms + OFFSET_MS);
}

/** IST wall-clock parts of an instant. `dayFraction` is 0 at midnight, 1 at the next. */
export function istClock(instant: Date | number): { day: string; hour: number; minute: number; dayFraction: number } {
  const ms = (typeof instant === "number" ? instant : instant.getTime()) + OFFSET_MS;
  const d = new Date(ms);
  const hour = d.getUTCHours();
  const minute = d.getUTCMinutes();
  return { day: fromMs(ms), hour, minute, dayFraction: (hour * 60 + minute) / 1440 };
}

/** The instant (epoch ms) at which an IST calendar day starts. */
export function istDayStartMs(day: string): number {
  return toMs(day) - OFFSET_MS;
}

/** Epoch ms of the final whistle: the end of the last competition day in IST. */
export function competitionEndMs(): number {
  return istDayStartMs(addDays(COMPETITION.endDate, 1));
}

export function competitionStartMs(): number {
  return istDayStartMs(COMPETITION.startDate);
}

export const TOTAL_DAYS = diffDays(COMPETITION.endDate, COMPETITION.startDate) + 1;

export function competitionDays(): string[] {
  return eachDay(COMPETITION.startDate, COMPETITION.endDate);
}

export function inCompetition(day: string): boolean {
  return day >= COMPETITION.startDate && day <= COMPETITION.endDate;
}

/** 1-based day number inside the competition (Oct 1 = 1, Dec 31 = 92). */
export function dayNumber(day: string): number {
  return diffDays(day, COMPETITION.startDate) + 1;
}

/**
 * The oldest day a participant (or their phone) may still write on `today`.
 * Normally `lockAfterDays` back; during the set-up grace period, all the way to the start.
 */
export function oldestOpenDay(today: string): string {
  if (today <= COMPETITION.onboardingEnds) return COMPETITION.startDate;
  const open = addDays(today, -COMPETITION.lockAfterDays);
  return open < COMPETITION.startDate ? COMPETITION.startDate : open;
}

export type Phase = "upcoming" | "live" | "finished";

export function phaseOn(today: string): Phase {
  if (today < COMPETITION.startDate) return "upcoming";
  if (today > COMPETITION.endDate) return "finished";
  return "live";
}

/**
 * Competition weeks run Monday–Sunday. Oct 1 2026 is a Thursday, so week 1 is a
 * four-day opener (Thu–Sun) and week 14 a four-day finale (Mon–Thu, Dec 28–31).
 */
export function weekNumber(day: string): number {
  const startMonday = addDays(COMPETITION.startDate, -((weekday(COMPETITION.startDate) + 6) % 7));
  return Math.floor(diffDays(day, startMonday) / 7) + 1;
}

export function weekRange(week: number): { start: string; end: string } {
  const startMonday = addDays(COMPETITION.startDate, -((weekday(COMPETITION.startDate) + 6) % 7));
  const monday = addDays(startMonday, (week - 1) * 7);
  const sunday = addDays(monday, 6);
  return {
    start: monday < COMPETITION.startDate ? COMPETITION.startDate : monday,
    end: sunday > COMPETITION.endDate ? COMPETITION.endDate : sunday,
  };
}

export const TOTAL_WEEKS = weekNumber(COMPETITION.endDate);

/** "3 Oct" */
export function formatDay(day: string): string {
  const [, m, d] = day.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]}`;
}

/** "Sat 3 Oct" */
export function formatDayLong(day: string): string {
  return `${WEEKDAYS[weekday(day)]} ${formatDay(day)}`;
}

export function monthName(day: string): string {
  return MONTHS[Number(day.split("-")[1]) - 1];
}

export function weekdayName(day: string): string {
  return WEEKDAYS[weekday(day)];
}
