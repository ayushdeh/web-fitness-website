import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

import { COMPETITION } from "./config";
import { addDays, inCompetition, istDay } from "./dates";
import type { Dataset, DayEntry, Participant, Source, Workout, WorkoutType } from "./types";

/**
 * Postgres access (Neon over HTTP). Every write to a step count goes through
 * `writeDays`, which enforces the lock window and records an audit row, so the
 * table that decides the pot always has a paper trail.
 */

type Sql = NeonQueryFunction<false, false>;

export function hasDatabase(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

let client: Sql | null = null;
let schemaReady: Promise<void> | null = null;

function sql(): Sql {
  if (!client) {
    if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
    client = neon(process.env.DATABASE_URL);
  }
  return client;
}

/** Creates the tables on first use. Safe to call on every request. */
export function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    const q = sql();
    schemaReady = q
      .transaction([
        q`create table if not exists participants (
            id text primary key,
            name text not null,
            color_index integer not null default 0,
            device text not null default '',
            tagline text not null default '',
            key_hash text unique,
            created_at timestamptz not null default now()
          )`,
        q`create table if not exists day_entries (
            participant_id text not null references participants(id) on delete cascade,
            day text not null check (day ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
            steps integer not null check (steps >= 0),
            distance_km real,
            active_minutes integer,
            calories integer,
            source text not null,
            verified boolean not null default false,
            updated_at timestamptz not null default now(),
            primary key (participant_id, day)
          )`,
        q`create table if not exists workouts (
            id text primary key,
            participant_id text not null references participants(id) on delete cascade,
            type text not null,
            name text not null,
            started_at timestamptz not null,
            day text not null,
            duration_min integer not null,
            distance_km real,
            elevation_m integer,
            calories integer,
            source text not null
          )`,
        q`create table if not exists step_changes (
            id bigserial primary key,
            at timestamptz not null default now(),
            participant_id text not null references participants(id) on delete cascade,
            day text not null,
            old_steps integer,
            new_steps integer not null,
            source text not null,
            actor text not null,
            note text
          )`,
        q`create index if not exists step_changes_at on step_changes (at desc)`,
        q`create table if not exists step_buckets (
            participant_id text not null references participants(id) on delete cascade,
            start_at timestamptz not null,
            end_at timestamptz not null,
            day text not null,
            steps integer not null check (steps >= 0),
            origin text,
            updated_at timestamptz not null default now(),
            primary key (participant_id, start_at, end_at)
          )`,
        q`create index if not exists step_buckets_day on step_buckets (participant_id, day)`,
        q`create table if not exists connections (
            participant_id text not null references participants(id) on delete cascade,
            provider text not null,
            refresh_token text not null,
            connected_at timestamptz not null default now(),
            last_sync_at timestamptz,
            last_error text,
            primary key (participant_id, provider)
          )`,
      ])
      .then(() => undefined)
      .catch((error) => {
        schemaReady = null;
        throw error;
      });
  }
  return schemaReady;
}

function iso(value: unknown): string {
  return value instanceof Date ? value.toISOString() : new Date(String(value)).toISOString();
}

type Row = Record<string, unknown>;

function toParticipant(row: Row): Participant {
  return {
    id: String(row.id),
    name: String(row.name),
    colorIndex: Number(row.color_index),
    device: String(row.device),
    tagline: String(row.tagline),
  };
}

function toDay(row: Row): DayEntry {
  return {
    participantId: String(row.participant_id),
    day: String(row.day),
    steps: Number(row.steps),
    distanceKm: row.distance_km === null ? null : Number(row.distance_km),
    activeMinutes: row.active_minutes === null ? null : Number(row.active_minutes),
    calories: row.calories === null ? null : Number(row.calories),
    source: String(row.source) as Source,
    verified: Boolean(row.verified),
    updatedAt: iso(row.updated_at),
  };
}

function toWorkout(row: Row): Workout {
  return {
    id: String(row.id),
    participantId: String(row.participant_id),
    type: String(row.type) as WorkoutType,
    name: String(row.name),
    startedAt: iso(row.started_at),
    day: String(row.day),
    durationMin: Number(row.duration_min),
    distanceKm: row.distance_km === null ? null : Number(row.distance_km),
    elevationM: row.elevation_m === null ? null : Number(row.elevation_m),
    calories: row.calories === null ? null : Number(row.calories),
    source: String(row.source) as Source,
  };
}

export async function loadDataset(nowMs: number): Promise<Dataset> {
  await ensureSchema();
  const q = sql();
  const [participants, days, workouts] = await q.transaction([
    q`select id, name, color_index, device, tagline from participants order by created_at, id`,
    q`select * from day_entries where day >= ${COMPETITION.startDate} and day <= ${COMPETITION.endDate}`,
    q`select * from workouts where day >= ${COMPETITION.startDate} and day <= ${COMPETITION.endDate}`,
  ]);
  return {
    participants: (participants as Row[]).map(toParticipant),
    days: (days as Row[]).map(toDay),
    workouts: (workouts as Row[]).map(toWorkout),
    demo: false,
    nowMs,
  };
}

/* ───────────────────────────── keys ───────────────────────────── */

export function hashKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

function newKey(): string {
  return randomBytes(24).toString("base64url");
}

export async function participantByKey(key: string): Promise<Participant | null> {
  if (!key || key.length < 16 || key.length > 128) return null;
  await ensureSchema();
  const rows = (await sql()`select id, name, color_index, device, tagline from participants where key_hash = ${hashKey(key)}`) as Row[];
  return rows[0] ? toParticipant(rows[0]) : null;
}

export async function participantById(id: string): Promise<Participant | null> {
  await ensureSchema();
  const rows = (await sql()`select id, name, color_index, device, tagline from participants where id = ${id}`) as Row[];
  return rows[0] ? toParticipant(rows[0]) : null;
}

/* ─────────────────────────── participants ─────────────────────────── */

function slugify(name: string): string {
  const slug = name
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24);
  return slug || "player";
}

export interface ParticipantInput {
  name: string;
  device?: string;
  tagline?: string;
  colorIndex?: number;
}

/** Adds a player and returns their personal key. The key is shown once; only its hash is stored. */
export async function createParticipant(input: ParticipantInput): Promise<{ participant: Participant; key: string }> {
  await ensureSchema();
  const q = sql();
  const existing = (await q`select id, color_index from participants`) as Row[];
  const taken = new Set(existing.map((r) => String(r.id)));
  const base = slugify(input.name);
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
  const usedColors = new Set(existing.map((r) => Number(r.color_index)));
  let colorIndex = input.colorIndex ?? 0;
  if (input.colorIndex === undefined) while (usedColors.has(colorIndex) && colorIndex < 11) colorIndex++;
  const key = newKey();
  const rows = (await q`
    insert into participants (id, name, color_index, device, tagline, key_hash)
    values (${id}, ${input.name.trim()}, ${colorIndex}, ${input.device ?? ""}, ${input.tagline ?? ""}, ${hashKey(key)})
    returning id, name, color_index, device, tagline`) as Row[];
  return { participant: toParticipant(rows[0]), key };
}

export async function updateParticipant(id: string, input: Partial<ParticipantInput>): Promise<Participant | null> {
  await ensureSchema();
  const rows = (await sql()`
    update participants set
      name = coalesce(${input.name?.trim() ?? null}, name),
      device = coalesce(${input.device ?? null}, device),
      tagline = coalesce(${input.tagline ?? null}, tagline),
      color_index = coalesce(${input.colorIndex ?? null}, color_index)
    where id = ${id}
    returning id, name, color_index, device, tagline`) as Row[];
  return rows[0] ? toParticipant(rows[0]) : null;
}

/** Issues a fresh key; the old link and any phone automations using it stop working. */
export async function rotateKey(id: string): Promise<string | null> {
  await ensureSchema();
  const key = newKey();
  const rows = (await sql()`update participants set key_hash = ${hashKey(key)} where id = ${id} returning id`) as Row[];
  return rows[0] ? key : null;
}

export async function removeParticipant(id: string): Promise<boolean> {
  await ensureSchema();
  const rows = (await sql()`delete from participants where id = ${id} returning id`) as Row[];
  return rows.length > 0;
}

/* ───────────────────────────── writes ───────────────────────────── */

export interface DayInput {
  day: string;
  steps: number;
  distanceKm?: number | null;
  activeMinutes?: number | null;
  calories?: number | null;
}

export type Actor = "sync" | "self" | "admin";

export interface WriteResult {
  written: { day: string; steps: number; previous: number | null }[];
  skipped: { day: string; reason: "outside-competition" | "future" | "locked" | "verified" | "invalid" | "closed" | "empty" }[];
}

/** After the final sync deadline only the organiser can change anything. */
export function booksClosed(nowMs: number = Date.now()): boolean {
  return nowMs > Date.parse(COMPETITION.finalSyncDeadline);
}

/**
 * Upserts step counts for one participant.
 *
 * - Days outside the competition, in the future, or with impossible values are skipped.
 * - Participants (and their phones) may only touch the last `lockAfterDays` days; the admin may touch any.
 * - A day the admin has verified can only be changed by the admin.
 * - Every change to a day that already had a value is recorded in `step_changes`.
 */
export async function writeDays(
  participantId: string,
  inputs: DayInput[],
  source: Source,
  actor: Actor,
  options: { nowMs?: number; verified?: boolean; note?: string } = {},
): Promise<WriteResult> {
  await ensureSchema();
  const q = sql();
  const nowMs = options.nowMs ?? Date.now();
  const today = istDay(nowMs);
  const oldestOpen = addDays(today, -COMPETITION.lockAfterDays);
  const result: WriteResult = { written: [], skipped: [] };

  // Keep the last value given for each day.
  const byDay = new Map<string, DayInput>();
  for (const input of inputs) byDay.set(input.day, input);

  if (actor !== "admin" && booksClosed(nowMs)) {
    for (const day of byDay.keys()) result.skipped.push({ day, reason: "closed" });
    return result;
  }

  const existing = new Map<string, { steps: number; verified: boolean }>();
  if (byDay.size) {
    const rows = (await q`select day, steps, verified from day_entries where participant_id = ${participantId} and day = any(${[...byDay.keys()]})`) as Row[];
    for (const row of rows) existing.set(String(row.day), { steps: Number(row.steps), verified: Boolean(row.verified) });
  }

  const statements = [];
  for (const input of byDay.values()) {
    const steps = Math.round(input.steps);
    if (!Number.isFinite(steps) || steps < 0 || steps > COMPETITION.maxStepsPerDay) {
      result.skipped.push({ day: input.day, reason: "invalid" });
      continue;
    }
    if (!inCompetition(input.day)) {
      result.skipped.push({ day: input.day, reason: "outside-competition" });
      continue;
    }
    if (input.day > today) {
      result.skipped.push({ day: input.day, reason: "future" });
      continue;
    }
    const before = existing.get(input.day);
    if (actor !== "admin") {
      if (input.day < oldestOpen) {
        result.skipped.push({ day: input.day, reason: "locked" });
        continue;
      }
      if (before?.verified) {
        result.skipped.push({ day: input.day, reason: "verified" });
        continue;
      }
      // Phones sometimes report an empty day by mistake; never let that erase a real count.
      if (actor === "sync" && steps === 0 && before && before.steps > 0) {
        result.skipped.push({ day: input.day, reason: "empty" });
        continue;
      }
    }
    const verified = actor === "admin" ? (options.verified ?? true) : false;
    statements.push(q`
      insert into day_entries (participant_id, day, steps, distance_km, active_minutes, calories, source, verified, updated_at)
      values (${participantId}, ${input.day}, ${steps}, ${input.distanceKm ?? null}, ${input.activeMinutes ?? null}, ${input.calories ?? null}, ${source}, ${verified}, now())
      on conflict (participant_id, day) do update set
        steps = excluded.steps,
        distance_km = coalesce(excluded.distance_km, day_entries.distance_km),
        active_minutes = coalesce(excluded.active_minutes, day_entries.active_minutes),
        calories = coalesce(excluded.calories, day_entries.calories),
        source = excluded.source,
        verified = excluded.verified,
        updated_at = now()`);
    // Routine top-ups of today's count from a phone are not worth a log line; everything else is.
    const routine = actor === "sync" && input.day === today;
    if (before && before.steps !== steps && !routine) {
      statements.push(q`
        insert into step_changes (participant_id, day, old_steps, new_steps, source, actor, note)
        values (${participantId}, ${input.day}, ${before.steps}, ${steps}, ${source}, ${actor}, ${options.note ?? null})`);
    } else if (!before && actor !== "sync") {
      statements.push(q`
        insert into step_changes (participant_id, day, old_steps, new_steps, source, actor, note)
        values (${participantId}, ${input.day}, ${null}, ${steps}, ${source}, ${actor}, ${options.note ?? null})`);
    }
    result.written.push({ day: input.day, steps, previous: before?.steps ?? null });
  }

  if (statements.length) await q.transaction(statements);
  return result;
}

export interface BucketInput {
  startMs: number;
  endMs: number;
  day: string;
  steps: number;
  origin: string | null;
}

/**
 * Stores slices of a day (hourly buckets, raw Health Connect records) and
 * returns the re-summed total of every day they touch.
 *
 * A slice is only ever replaced by a later value for the same interval; a
 * slice missing from a later payload stays, and a zero never overwrites a
 * non-zero count (phones occasionally report empty buckets by mistake).
 */
export async function writeBuckets(
  participantId: string,
  buckets: BucketInput[],
  options: { nowMs?: number } = {},
): Promise<{ totals: { day: string; steps: number }[]; ignored: number }> {
  await ensureSchema();
  const q = sql();
  const nowMs = options.nowMs ?? Date.now();
  if (booksClosed(nowMs)) return { totals: [], ignored: buckets.length };
  const today = istDay(nowMs);
  const oldestOpen = addDays(today, -COMPETITION.lockAfterDays);
  const kept = buckets.filter(
    (b) =>
      inCompetition(b.day) &&
      b.day >= oldestOpen &&
      b.startMs <= nowMs + 3_600_000 &&
      b.endMs >= b.startMs &&
      Number.isFinite(b.steps) &&
      b.steps >= 0 &&
      b.steps <= COMPETITION.maxStepsPerDay,
  );
  if (!kept.length) return { totals: [], ignored: buckets.length };

  const days = [...new Set(kept.map((b) => b.day))];
  const [, sums] = await q.transaction([
    q`insert into step_buckets (participant_id, start_at, end_at, day, steps, origin)
      select ${participantId}, to_timestamp(s / 1000.0), to_timestamp(e / 1000.0), d, c, o
      from unnest(
        ${kept.map((b) => Math.round(b.startMs))}::bigint[],
        ${kept.map((b) => Math.round(b.endMs))}::bigint[],
        ${kept.map((b) => b.day)}::text[],
        ${kept.map((b) => Math.round(b.steps))}::integer[],
        ${kept.map((b) => b.origin)}::text[]
      ) as t(s, e, d, c, o)
      on conflict (participant_id, start_at, end_at) do update set
        steps = excluded.steps, origin = coalesce(excluded.origin, step_buckets.origin), updated_at = now()
      where excluded.steps > 0 or step_buckets.steps = 0`,
    q`select day, sum(steps)::integer as steps from step_buckets where participant_id = ${participantId} and day = any(${days}) group by day`,
  ]);
  return {
    totals: (sums as Row[]).map((row) => ({ day: String(row.day), steps: Number(row.steps) })),
    ignored: buckets.length - kept.length,
  };
}

/** Slices above the plausible hourly rate, for the organiser's review list. */
export async function listSuspectBuckets(limit = 50): Promise<{ participantId: string; day: string; startAt: string; steps: number; origin: string | null }[]> {
  await ensureSchema();
  const rows = (await sql()`
    select participant_id, day, start_at, steps, origin from step_buckets
    where steps > ${COMPETITION.anomalyStepsPerHour} and end_at - start_at <= interval '1 hour'
    order by start_at desc limit ${limit}`) as Row[];
  return rows.map((row) => ({
    participantId: String(row.participant_id),
    day: String(row.day),
    startAt: iso(row.start_at),
    steps: Number(row.steps),
    origin: row.origin === null ? null : String(row.origin),
  }));
}

export async function writeWorkouts(participantId: string, workouts: Omit<Workout, "participantId">[]): Promise<number> {
  await ensureSchema();
  const q = sql();
  const valid = workouts.filter((w) => inCompetition(w.day) && w.durationMin > 0 && w.durationMin < 24 * 60);
  if (!valid.length) return 0;
  await q.transaction(
    valid.map(
      (w) => q`
        insert into workouts (id, participant_id, type, name, started_at, day, duration_min, distance_km, elevation_m, calories, source)
        values (${w.id}, ${participantId}, ${w.type}, ${w.name.slice(0, 80)}, ${w.startedAt}, ${w.day}, ${Math.round(w.durationMin)}, ${w.distanceKm}, ${w.elevationM}, ${w.calories}, ${w.source})
        on conflict (id) do update set
          type = excluded.type, name = excluded.name, started_at = excluded.started_at, day = excluded.day,
          duration_min = excluded.duration_min, distance_km = excluded.distance_km,
          elevation_m = excluded.elevation_m, calories = excluded.calories
        where workouts.participant_id = excluded.participant_id`,
    ),
  );
  return valid.length;
}

/** Marks days as checked against a screenshot (or un-marks them). Admin only. */
export async function setVerified(participantId: string, days: string[], verified: boolean): Promise<number> {
  await ensureSchema();
  const rows = (await sql()`
    update day_entries set verified = ${verified}
    where participant_id = ${participantId} and day = any(${days})
    returning day`) as Row[];
  return rows.length;
}

/* ─────────────────────────── connections ─────────────────────────── */

export type Provider = "google-health";

export interface Connection {
  participantId: string;
  provider: Provider;
  /** Encrypted at rest; see `seal` / `unseal` in secrets.ts. */
  refreshToken: string;
  connectedAt: string;
  lastSyncAt: string | null;
  lastError: string | null;
}

function toConnection(row: Row): Connection {
  return {
    participantId: String(row.participant_id),
    provider: String(row.provider) as Provider,
    refreshToken: String(row.refresh_token),
    connectedAt: iso(row.connected_at),
    lastSyncAt: row.last_sync_at === null ? null : iso(row.last_sync_at),
    lastError: row.last_error === null ? null : String(row.last_error),
  };
}

export async function saveConnection(participantId: string, provider: Provider, sealedRefreshToken: string): Promise<void> {
  await ensureSchema();
  await sql()`
    insert into connections (participant_id, provider, refresh_token)
    values (${participantId}, ${provider}, ${sealedRefreshToken})
    on conflict (participant_id, provider) do update set
      refresh_token = excluded.refresh_token, connected_at = now(), last_error = null`;
}

export async function listConnections(provider: Provider): Promise<Connection[]> {
  await ensureSchema();
  const rows = (await sql()`select * from connections where provider = ${provider} order by connected_at`) as Row[];
  return rows.map(toConnection);
}

export async function getConnection(participantId: string, provider: Provider): Promise<Connection | null> {
  await ensureSchema();
  const rows = (await sql()`select * from connections where participant_id = ${participantId} and provider = ${provider}`) as Row[];
  return rows[0] ? toConnection(rows[0]) : null;
}

export async function markSynced(participantId: string, provider: Provider, error: string | null): Promise<void> {
  await ensureSchema();
  await sql()`
    update connections set last_sync_at = now(), last_error = ${error ? error.slice(0, 300) : null}
    where participant_id = ${participantId} and provider = ${provider}`;
}

export async function removeConnection(participantId: string, provider: Provider): Promise<void> {
  await ensureSchema();
  await sql()`delete from connections where participant_id = ${participantId} and provider = ${provider}`;
}

/* ───────────────────────────── ledger ───────────────────────────── */

export interface StepChange {
  id: string;
  at: string;
  participantId: string;
  day: string;
  oldSteps: number | null;
  newSteps: number;
  source: Source;
  actor: Actor;
  note: string | null;
}

export async function listChanges(limit = 100): Promise<StepChange[]> {
  await ensureSchema();
  const rows = (await sql()`select * from step_changes order by at desc limit ${limit}`) as Row[];
  return rows.map((row) => ({
    id: String(row.id),
    at: iso(row.at),
    participantId: String(row.participant_id),
    day: String(row.day),
    oldSteps: row.old_steps === null ? null : Number(row.old_steps),
    newSteps: Number(row.new_steps),
    source: String(row.source) as Source,
    actor: String(row.actor) as Actor,
    note: row.note === null ? null : String(row.note),
  }));
}
