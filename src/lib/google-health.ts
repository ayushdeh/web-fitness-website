import "server-only";

import { COMPETITION } from "./config";
import { addDays, istDay } from "./dates";
import { workoutType, type ParsedWorkout } from "./ingest";
import { seal, unseal } from "./secrets";
import { claimStaleConnections, getConnection, listConnections, markSynced, saveConnection, writeDays, writeWorkouts, type DayInput } from "./store";

/**
 * Google Health API (the successor to the Fitbit Web API): the server pulls
 * daily step totals with the participant's consent, so nobody's phone has to
 * post numbers. Covers Fitbit, Pixel Watch and phone tracking in the Google
 * Health app, plus whatever that app reads from Health Connect.
 *
 * Endpoint shapes follow Google's v4 reference as of October 2026. Run one
 * real account through it before trusting it with the leaderboard.
 */

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const API = "https://health.googleapis.com/v4/users/me/dataTypes";
const SCOPE = "https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly";
/** Google caps a daily step roll-up at 90 days per request. */
const MAX_RANGE_DAYS = 90;
/** Days re-read on every sync so late watch uploads are picked up. */
const TRAILING_DAYS = 8;

export function googleConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export function googleAuthUrl(redirectUri: string, state: string): string {
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: SCOPE,
    access_type: "offline",
    // Forces Google to hand back a refresh token even if this account consented before.
    prompt: "consent",
    state,
  });
  return `${AUTH_URL}?${params}`;
}

async function tokenRequest(body: Record<string, string>): Promise<{ access_token: string; refresh_token?: string }> {
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      ...body,
    }),
    cache: "no-store",
  });
  const json = (await response.json().catch(() => ({}))) as Record<string, string>;
  if (!response.ok || !json.access_token) {
    throw new Error(`Google token error: ${json.error ?? response.status}${json.error_description ? ` (${json.error_description})` : ""}`);
  }
  return json as { access_token: string; refresh_token?: string };
}

/** Finishes the OAuth round trip and stores the (encrypted) refresh token. */
export async function connectGoogle(participantId: string, code: string, redirectUri: string): Promise<void> {
  const tokens = await tokenRequest({ grant_type: "authorization_code", code, redirect_uri: redirectUri });
  if (!tokens.refresh_token) throw new Error("Google did not return a refresh token. Remove the app at myaccount.google.com/permissions and connect again.");
  // Claimed, so a page view does not start a second sync while the callback runs the first.
  await saveConnection(participantId, "google-health", seal(tokens.refresh_token), { claim: true });
}

type CivilDate = { year: number; month: number; day: number };

function civil(day: string): CivilDate {
  const [year, month, d] = day.split("-").map(Number);
  return { year, month, day: d };
}

function fromCivil(date: Partial<CivilDate> | undefined): string | null {
  if (!date?.year || !date.month || !date.day) return null;
  return `${date.year}-${String(date.month).padStart(2, "0")}-${String(date.day).padStart(2, "0")}`;
}

async function api<T>(accessToken: string, path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API}/${path}`, {
    ...init,
    headers: { authorization: `Bearer ${accessToken}`, accept: "application/json", "content-type": "application/json", ...init?.headers },
    cache: "no-store",
  });
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`Google Health ${response.status} on ${path.split("?")[0]}: ${text.slice(0, 200)}`);
  }
  return (await response.json()) as T;
}

interface RollupResponse {
  rollupDataPoints?: { civilStartTime?: { date?: CivilDate } & Partial<CivilDate>; steps?: { countSum?: string | number } }[];
}

/** Daily step totals for [from, to], inclusive, as Google reconciles them across the user's sources. */
async function dailySteps(accessToken: string, from: string, to: string): Promise<DayInput[]> {
  const out: DayInput[] = [];
  for (let start = from; start <= to; start = addDays(start, MAX_RANGE_DAYS)) {
    const lastInChunk = addDays(start, MAX_RANGE_DAYS - 1);
    // The range is closed-open, so the end is the day after the last one wanted.
    const end = addDays(lastInChunk < to ? lastInChunk : to, 1);
    const data = await api<RollupResponse>(accessToken, "steps/dataPoints:dailyRollUp", {
      method: "POST",
      body: JSON.stringify({
        range: { start: civil(start), end: civil(end) },
        windowSizeDays: 1,
        dataSourceFamily: "users/me/dataSourceFamilies/all-sources",
      }),
    });
    for (const point of data.rollupDataPoints ?? []) {
      // The civil time is documented as { year, month, day }; tolerate a nested { date } as well.
      const day = fromCivil(point.civilStartTime?.date ?? point.civilStartTime);
      const steps = Number(point.steps?.countSum);
      // A missing day means "not synced yet", not zero, so only real numbers are stored.
      if (day && Number.isFinite(steps)) out.push({ day, steps });
    }
  }
  return out;
}

interface ExerciseResponse {
  dataPoints?: Record<string, unknown>[];
  nextPageToken?: string;
}

function seconds(duration: unknown): number | null {
  const value = typeof duration === "string" ? Number(duration.replace(/s$/, "")) : NaN;
  return Number.isFinite(value) ? value : null;
}

/** Recorded workouts since `from`. Best effort: the feed is decoration, the step totals are not. */
async function exercises(accessToken: string, from: string): Promise<ParsedWorkout[]> {
  const out: ParsedWorkout[] = [];
  let pageToken = "";
  for (let page = 0; page < 8; page++) {
    const query = new URLSearchParams({ filter: `exercise.interval.civil_start_time >= "${from}T00:00:00"`, pageSize: "25" });
    if (pageToken) query.set("pageToken", pageToken);
    const data = await api<ExerciseResponse>(accessToken, `exercise/dataPoints?${query}`);
    for (const point of data.dataPoints ?? []) {
      const exercise = (point.exercise ?? point) as Record<string, unknown>;
      const interval = (exercise.interval ?? {}) as Record<string, unknown>;
      const startMs = Date.parse(String(interval.startTime ?? ""));
      const endMs = Date.parse(String(interval.endTime ?? ""));
      if (Number.isNaN(startMs)) continue;
      const summary = (exercise.metricsSummary ?? {}) as Record<string, unknown>;
      const active = seconds(exercise.activeDuration) ?? (Number.isNaN(endMs) ? null : (endMs - startMs) / 1000);
      if (!active || active <= 0) continue;
      const label = String(exercise.displayName ?? exercise.exerciseType ?? "Workout");
      const millimetres = Number(summary.distanceMillimeters);
      const kcal = Number(summary.caloriesKcal);
      out.push({
        id: `gh:${String(point.name ?? startMs)}`.slice(0, 120),
        type: workoutType(`${String(exercise.exerciseType ?? "")} ${label}`),
        name: label.replace(/_/g, " ").replace(/\b([A-Z])([A-Z]+)\b/g, (_, a: string, b: string) => a + b.toLowerCase()).slice(0, 80),
        startedAt: new Date(startMs).toISOString(),
        day: istDay(startMs),
        durationMin: Math.max(1, Math.round(active / 60)),
        distanceKm: Number.isFinite(millimetres) && millimetres > 0 ? Math.round(millimetres / 100_000) / 10 : null,
        elevationM: null,
        calories: Number.isFinite(kcal) && kcal > 0 ? Math.round(kcal) : null,
      });
    }
    if (!data.nextPageToken) break;
    pageToken = data.nextPageToken;
  }
  return out;
}

export interface SyncOutcome {
  participantId: string;
  ok: boolean;
  days: number;
  workouts: number;
  error?: string;
}

/** Pulls one participant's steps and workouts. `full` re-reads the whole season instead of the trailing week. */
export async function syncGoogle(participantId: string, options: { full?: boolean } = {}): Promise<SyncOutcome> {
  try {
    const connection = await getConnection(participantId, "google-health");
    if (!connection) return { participantId, ok: false, days: 0, workouts: 0, error: "not connected" };
    const { access_token: accessToken } = await tokenRequest({ grant_type: "refresh_token", refresh_token: unseal(connection.refreshToken) });

    const today = istDay(Date.now());
    const last = today > COMPETITION.endDate ? COMPETITION.endDate : today;
    if (last < COMPETITION.startDate) {
      await markSynced(participantId, "google-health", null);
      return { participantId, ok: true, days: 0, workouts: 0 };
    }
    const trailing = addDays(today, -TRAILING_DAYS);
    const from = options.full || !connection.lastSyncAt || trailing < COMPETITION.startDate ? COMPETITION.startDate : trailing;

    const days = await dailySteps(accessToken, from, last);
    const written = await writeDays(participantId, days, "google-health", "sync");

    let workoutCount = 0;
    try {
      const found = await exercises(accessToken, from);
      workoutCount = await writeWorkouts(participantId, found.map((w) => ({ ...w, source: "google-health" as const })));
    } catch (error) {
      console.warn(`[google-health] workouts skipped for ${participantId}:`, error);
    }

    await markSynced(participantId, "google-health", null);
    return { participantId, ok: true, days: written.written.length, workouts: workoutCount };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await markSynced(participantId, "google-health", message).catch(() => undefined);
    return { participantId, ok: false, days: 0, workouts: 0, error: message };
  }
}

/** Syncs every connected participant, one at a time (Google's limit is per user, so this is gentle). */
export async function syncAllGoogle(options: { full?: boolean; staleMinutes?: number } = {}): Promise<SyncOutcome[]> {
  if (!googleConfigured()) return [];
  // The page-view top-up claims stale connections atomically, so a burst of visits starts one pass, not many.
  const connections = options.staleMinutes ? await claimStaleConnections("google-health", options.staleMinutes) : await listConnections("google-health");
  const outcomes: SyncOutcome[] = [];
  for (const connection of connections) outcomes.push(await syncGoogle(connection.participantId, options));
  return outcomes;
}
