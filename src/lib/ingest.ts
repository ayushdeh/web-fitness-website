import { isDay, istDay } from "./dates";
import type { Source, WorkoutType } from "./types";

/**
 * Turns whatever a phone posts into one shape. Four payloads are understood:
 *
 *  - "simple"             { date, steps } or { days: [...] }                (scripts, curl, the site's own form)
 *  - "shortcut"           { values: "8421\n10233", dates: "…\n…" }           (the iOS Shortcut)
 *  - "health-auto-export" { data: { metrics: [...], workouts: [...] } }      (Health Auto Export on iPhone)
 *  - "hc-webhook"         { steps: [{ count, start_time, end_time }], … }    (HC Webhook on Android)
 *
 * Pure functions only, so the parsing can be tested without a database.
 */

export interface ParsedDay {
  day: string;
  steps: number;
  distanceKm?: number | null;
  activeMinutes?: number | null;
  calories?: number | null;
}

/** A slice of a day (an hour from Health Auto Export, a raw record from Health Connect). */
export interface ParsedBucket {
  startMs: number;
  endMs: number;
  /** Calendar day the slice belongs to, in the sender's own time zone where the payload says so. */
  day: string;
  steps: number;
  /** Device or app that recorded it, when the payload says so. */
  origin: string | null;
}

export interface ParsedWorkout {
  id: string;
  type: WorkoutType;
  name: string;
  startedAt: string;
  day: string;
  durationMin: number;
  distanceKm: number | null;
  elevationM: number | null;
  calories: number | null;
}

export interface ParsedPayload {
  format: "simple" | "shortcut" | "health-auto-export" | "hc-webhook";
  source: Source;
  /** Whole-day totals to store as they are. */
  days: ParsedDay[];
  /** Slices to store and re-sum into day totals. */
  buckets: ParsedBucket[];
  /** Non-scoring extras for days whose steps arrive as buckets. */
  extras: Omit<ParsedDay, "steps">[];
  workouts: ParsedWorkout[];
  notes: string[];
}

export class IngestError extends Error {}

const MAX_POINTS = 6000;

type Json = Record<string, unknown>;

function isObject(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function num(value: unknown): number | null {
  const n = typeof value === "string" ? Number(value.replace(/,/g, "")) : typeof value === "number" ? value : NaN;
  return Number.isFinite(n) ? n : null;
}

const DAY_PREFIX = /^(\d{4})-(\d{2})-(\d{2})/;

const HAS_ZONE = /(Z|[+-]\d{2}:?\d{2})\s*$/i;
const HALF_DAY_MS = 12 * 3_600_000;

/**
 * Every day on this site is an IST calendar day, whatever the phone's own clock says.
 *
 * `dayOfTotal` files a whole-day total. Phones stamp those with the start of their own local
 * day, so the total goes to the IST day that holds most of that local day (its noon). For a
 * phone in India that is simply the date it says. A bare date ("2026-10-03") is taken as IST.
 */
function dayOfTotal(text: string): string | null {
  const value = text.trim();
  const literal = DAY_PREFIX.exec(value);
  // Only real calendar days: "2026-10-45" has the right shape and must still be refused.
  if (literal && !isDay(literal[0])) return null;
  if (literal && (value.length === 10 || !HAS_ZONE.test(value))) return literal[0];
  const ms = toMs(value);
  if (ms === null) return null;
  return istDay(/[T ]00:00(:00(\.0+)?)?\s*(Z|[+-])/i.test(value) ? ms + HALF_DAY_MS : ms);
}

/** The IST day an instant falls on: for hourly slices and workouts, whose exact time is known. */
function dayOfInstant(text: string): string | null {
  const ms = toMs(text);
  return ms === null ? null : istDay(ms);
}

/**
 * Epoch ms for ISO strings and for Health Auto Export's "yyyy-MM-dd HH:mm:ss Z".
 * A timestamp with no zone of its own is read as IST wall time, not as the server's.
 */
function toMs(text: string): number | null {
  const value = text.trim();
  const literal = DAY_PREFIX.exec(value);
  if (literal && !isDay(literal[0])) return null;
  const spaced = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2}) ([+-]\d{2}):?(\d{2})$/.exec(value);
  let iso = spaced ? `${spaced[1]}T${spaced[2]}${spaced[3]}:${spaced[4]}` : value;
  if (literal && value.length === 10) iso = `${value}T00:00:00+05:30`;
  else if (literal && !HAS_ZONE.test(value)) iso = `${value.replace(" ", "T")}+05:30`;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? null : ms;
}

function normaliseName(name: unknown): string {
  return String(name ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export function workoutType(label: string): WorkoutType {
  const text = label.toLowerCase();
  if (/hik|trek|trail walk/.test(text)) return "hike";
  if (/run|jog|treadmill/.test(text)) return "run";
  if (/walk/.test(text)) return "walk";
  if (/cycl|bik|ride|spin/.test(text)) return "ride";
  if (/swim|pool/.test(text)) return "swim";
  if (/yoga|pilates|stretch|mind|flexib|barre/.test(text)) return "yoga";
  if (/strength|weight|functional|core|hiit|cross|gym|calisthen/.test(text)) return "strength";
  if (/football|soccer|cricket|badminton|tennis|basket|squash|padel|pickle|volley|dance|zumba|box|martial|climb|row|skat|golf|hockey/.test(text)) return "sport";
  return "other";
}

function quantity(value: unknown, wanted: "km" | "kcal" | "m"): number | null {
  // Health Auto Export writes { qty, units }; be lenient about bare numbers too.
  const qty = isObject(value) ? num(value.qty) : num(value);
  if (qty === null) return null;
  const units = isObject(value) ? String(value.units ?? "").toLowerCase() : "";
  if (wanted === "km") return units.startsWith("mi") ? qty * 1.609344 : units === "m" ? qty / 1000 : qty;
  if (wanted === "kcal") return units === "kj" ? qty / 4.184 : qty;
  return units.startsWith("ft") ? qty * 0.3048 : qty;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/* ───────────────────────── Health Auto Export ───────────────────────── */

function parseHealthAutoExport(data: Json): ParsedPayload {
  const out: ParsedPayload = { format: "health-auto-export", source: "apple-health", days: [], buckets: [], extras: [], workouts: [], notes: [] };
  const metrics = Array.isArray(data.metrics) ? data.metrics.filter(isObject) : [];
  const extras = new Map<string, Omit<ParsedDay, "steps">>();
  const extra = (day: string) => {
    if (!extras.has(day)) extras.set(day, { day });
    return extras.get(day)!;
  };

  for (const metric of metrics) {
    const name = normaliseName(metric.name);
    const units = String(metric.units ?? "").toLowerCase();
    const points = (Array.isArray(metric.data) ? metric.data.filter(isObject) : []).slice(0, MAX_POINTS);

    if (name === "step_count" || name === "steps") {
      const parsed = points
        .map((p) => {
          const date = String(p.date ?? "");
          const ms = toMs(date);
          const qty = num(p.qty);
          // The phone's own date, used only to tell "one total per day" from "many slices per day".
          const phoneDate = DAY_PREFIX.exec(date.trim())?.[0];
          return phoneDate && ms !== null && qty !== null ? { date, phoneDate, ms, qty, midnight: /[ T]00:00:00/.test(date), origin: p.source ? String(p.source).slice(0, 120) : null } : null;
        })
        .filter((p) => p !== null);
      const perDate = new Map<string, number>();
      for (const p of parsed) perDate.set(p.phoneDate, (perDate.get(p.phoneDate) ?? 0) + 1);
      const dailyTotals = parsed.every((p) => p.midnight && perDate.get(p.phoneDate) === 1);
      for (const p of parsed) {
        if (dailyTotals) {
          const day = dayOfTotal(p.date);
          if (day) out.days.push({ day, steps: Math.round(p.qty) });
        } else {
          // An hour's exact instants are known, so it is filed under the IST day it started in.
          out.buckets.push({ startMs: p.ms, endMs: p.ms + 3_600_000, day: istDay(p.ms), steps: Math.round(p.qty), origin: p.origin });
        }
      }
      continue;
    }

    // Non-scoring extras: summed per day from whatever the payload carries.
    const field = name === "walking_running_distance" ? "distanceKm" : name === "active_energy" ? "calories" : name === "apple_exercise_time" ? "activeMinutes" : null;
    if (!field) continue;
    const sums = new Map<string, number>();
    for (const p of points) {
      const date = String(p.date ?? "");
      const day = /[ T]00:00:00/.test(date) ? dayOfTotal(date) : dayOfInstant(date);
      const qty = num(p.qty);
      if (day && qty !== null) sums.set(day, (sums.get(day) ?? 0) + qty);
    }
    for (const [day, total] of sums) {
      if (field === "distanceKm") extra(day).distanceKm = round1(units.startsWith("mi") ? total * 1.609344 : total);
      else if (field === "calories") extra(day).calories = Math.round(units === "kj" ? total / 4.184 : total);
      else extra(day).activeMinutes = Math.round(total);
    }
  }

  // With daily totals the extras ride along on the same rows.
  if (out.days.length) {
    out.days = out.days.map((d) => ({ ...d, ...extras.get(d.day) }));
  } else {
    out.extras = [...extras.values()];
  }

  const workouts = Array.isArray(data.workouts) ? data.workouts.filter(isObject).slice(0, 500) : [];
  for (const w of workouts) {
    const start = String(w.start ?? "");
    const startMs = toMs(start);
    const day = dayOfInstant(start);
    const seconds = num(w.duration) ?? (toMs(String(w.end ?? "")) !== null && startMs !== null ? (toMs(String(w.end))! - startMs) / 1000 : null);
    if (startMs === null || !day || seconds === null || seconds <= 0) continue;
    const name = String(w.name ?? "Workout").slice(0, 80);
    const distance = quantity(w.distance, "km");
    const elevation = quantity(w.elevationUp, "m");
    const energy = quantity(w.activeEnergyBurned ?? w.activeEnergy, "kcal");
    out.workouts.push({
      id: `hae:${String(w.id ?? `${startMs}:${name}`)}`.slice(0, 120),
      type: workoutType(name),
      name,
      startedAt: new Date(startMs).toISOString(),
      day,
      durationMin: Math.max(1, Math.round(seconds / 60)),
      distanceKm: distance === null ? null : round1(distance),
      elevationM: elevation === null ? null : Math.round(elevation),
      calories: energy === null ? null : Math.round(energy),
    });
  }

  if (!out.days.length && !out.buckets.length && !out.workouts.length) out.notes.push("No step_count metric or workouts in the payload.");
  return out;
}

/* ───────────────────────────── HC Webhook ───────────────────────────── */

function parseHcWebhook(body: Json): ParsedPayload {
  const out: ParsedPayload = { format: "hc-webhook", source: "health-connect", days: [], buckets: [], extras: [], workouts: [], notes: [] };
  const steps = Array.isArray(body.steps) ? body.steps.filter(isObject).slice(0, MAX_POINTS) : [];
  let typedIn = 0;
  for (const record of steps) {
    const startMs = toMs(String(record.start_time ?? ""));
    const endMs = toMs(String(record.end_time ?? ""));
    const count = num(record.count);
    if (startMs === null || endMs === null || count === null || endMs < startMs) continue;
    // Health Connect marks hand-typed records (recording method 3, "manual entry"). Those never count.
    // The app's full-resolution records carry these under "metadata"; older builds had them at the top level.
    const meta = isObject(record.metadata) ? record.metadata : {};
    const method = String(record.recording_method ?? record.recordingMethod ?? meta.recording_method ?? meta.recordingMethod ?? "").toLowerCase();
    if (method === "3" || method.includes("manual")) {
      typedIn++;
      continue;
    }
    const origin = record.data_origin ?? record.dataOrigin ?? meta.data_origin ?? meta.dataOrigin ?? record.source;
    // Health Connect records carry no local offset here, so the day is taken in IST.
    out.buckets.push({ startMs, endMs, day: istDay(startMs), steps: Math.round(count), origin: origin ? String(origin).slice(0, 120) : null });
  }
  if (typedIn) out.notes.push(`Ignored ${typedIn} manually entered step record${typedIn === 1 ? "" : "s"}.`);
  const sessions = Array.isArray(body.exercise) ? body.exercise.filter(isObject).slice(0, 500) : [];
  for (const session of sessions) {
    const startMs = toMs(String(session.start_time ?? ""));
    const endMs = toMs(String(session.end_time ?? ""));
    const seconds = num(session.duration_seconds) ?? (startMs !== null && endMs !== null ? (endMs - startMs) / 1000 : null);
    if (startMs === null || seconds === null || seconds <= 0) continue;
    const label = String(session.type ?? "Workout").replace(/^EXERCISE_TYPE_/, "").replace(/_/g, " ").toLowerCase();
    const metres = num(session.distance_meters);
    const kcal = num(session.calories ?? session.active_calories);
    out.workouts.push({
      id: `hc:${startMs}:${label}`.slice(0, 120),
      type: workoutType(label),
      name: label.replace(/\b\w/g, (c) => c.toUpperCase()).slice(0, 80),
      startedAt: new Date(startMs).toISOString(),
      day: istDay(startMs),
      durationMin: Math.max(1, Math.round(seconds / 60)),
      distanceKm: metres === null ? null : round1(metres / 1000),
      elevationM: null,
      calories: kcal === null ? null : Math.round(kcal),
    });
  }
  return out;
}

/* ───────────────────────── Shortcut and simple ───────────────────────── */

function lines(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((v) => String(v).trim()).filter(Boolean);
  return String(value ?? "")
    .split(/\r?\n/)
    .map((v) => v.trim())
    .filter(Boolean);
}

function parseShortcut(body: Json): ParsedPayload {
  const out: ParsedPayload = { format: "shortcut", source: "apple-health", days: [], buckets: [], extras: [], workouts: [], notes: [] };
  const values = lines(body.values);
  const dates = lines(body.dates);
  if (values.length !== dates.length) throw new IngestError(`values (${values.length}) and dates (${dates.length}) must have the same number of lines`);
  const totals = new Map<string, number>();
  values.forEach((value, i) => {
    const steps = num(value);
    const day = dayOfTotal(dates[i]);
    if (steps === null || !day) {
      out.notes.push(`Skipped line ${i + 1}: could not read "${dates[i]}" / "${value}".`);
      return;
    }
    // "Group by Day" yields one line per day; summing keeps an hourly grouping correct too.
    totals.set(day, (totals.get(day) ?? 0) + steps);
  });
  // "In the last N days" is a rolling window in Shortcuts, so the oldest day it returns can be
  // only part of a day. With several days in hand, leave that first one out.
  const ordered = [...totals.entries()].sort(([a], [b]) => a.localeCompare(b));
  if (ordered.length > 1) {
    const [partial] = ordered.shift()!;
    out.notes.push(`Left out ${partial}: the first day of a rolling window may be incomplete.`);
  }
  for (const [day, steps] of ordered) out.days.push({ day, steps: Math.round(steps) });
  return out;
}

function parseSimple(body: Json): ParsedPayload {
  // A hand-built post is a typed-in number as far as trust goes, whatever it calls itself:
  // it is always stored as "manual" and always lands in the public ledger.
  const out: ParsedPayload = { format: "simple", source: "manual", days: [], buckets: [], extras: [], workouts: [], notes: [] };
  const rows = Array.isArray(body.days) ? body.days.filter(isObject) : [body];
  for (const row of rows.slice(0, 200)) {
    const day = dayOfTotal(String(row.date ?? row.day ?? ""));
    const steps = num(row.steps);
    if (!day || steps === null) continue;
    out.days.push({
      day,
      steps: Math.round(steps),
      distanceKm: num(row.distanceKm),
      activeMinutes: num(row.activeMinutes),
      calories: num(row.calories),
    });
  }
  const workouts = Array.isArray(body.workouts) ? body.workouts.filter(isObject).slice(0, 100) : [];
  for (const w of workouts) {
    const start = String(w.startedAt ?? w.start ?? "");
    const startMs = toMs(start);
    const minutes = num(w.durationMin);
    if (startMs === null || minutes === null || minutes <= 0) continue;
    const name = String(w.name ?? w.type ?? "Workout").slice(0, 80);
    const type = String(w.type ?? "");
    out.workouts.push({
      id: `api:${String(w.id ?? `${startMs}:${name}`)}`.slice(0, 120),
      type: (["run", "walk", "hike", "ride", "strength", "yoga", "swim", "sport", "other"] as string[]).includes(type) ? (type as WorkoutType) : workoutType(`${type} ${name}`),
      name,
      startedAt: new Date(startMs).toISOString(),
      day: istDay(startMs),
      durationMin: Math.round(minutes),
      distanceKm: num(w.distanceKm),
      elevationM: num(w.elevationM),
      calories: num(w.calories),
    });
  }
  if (!out.days.length && !out.workouts.length) throw new IngestError('Nothing to store. Send { "date": "YYYY-MM-DD", "steps": 12345 } or one of the supported app formats.');
  return out;
}

export function parsePayload(body: unknown): ParsedPayload {
  if (!isObject(body)) throw new IngestError("Body must be a JSON object.");
  if (isObject(body.data) && (Array.isArray(body.data.metrics) || Array.isArray(body.data.workouts))) return parseHealthAutoExport(body.data);
  if (Array.isArray(body.metrics)) return parseHealthAutoExport(body);
  if (Array.isArray(body.steps) || Array.isArray(body.exercise)) return parseHcWebhook(body);
  if ("values" in body && "dates" in body) return parseShortcut(body);
  return parseSimple(body);
}
