import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

import { COMPETITION } from "./config";
import { addDays, inCompetition, isDay, istDay, oldestOpenDay } from "./dates";
import { reconcile, settle, type Slice } from "./slices";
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
        q`alter table connections add column if not exists sync_started_at timestamptz`,
        q`alter table connections add column if not exists consented_at timestamptz`,
      ])
      .then(() => undefined)
      .catch((error) => {
        schemaReady = null;
        throw error;
      });
  }
  return schemaReady;
}

/** A one-row query: is the database answering? Asked before a background refresh re-renders a page. */
export async function databaseAlive(): Promise<boolean> {
  try {
    await sql()`select 1`;
    return true;
  } catch {
    return false;
  }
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

/**
 * The fingerprint of a player's current key (the first characters of its hash; not a secret).
 * Sessions carry it, so issuing a new key signs out browsers that used the old one.
 */
export async function sessionTagFor(id: string): Promise<string | null> {
  await ensureSchema();
  const rows = (await sql()`select left(key_hash, 12) as tag from participants where id = ${id}`) as Row[];
  return rows[0]?.tag ? String(rows[0].tag) : null;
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
  skipped: { day: string; reason: "outside-competition" | "future" | "locked" | "verified" | "invalid" | "closed" | "empty" | "lower" }[];
}

/** After the final sync deadline only the organiser can change anything. */
export function booksClosed(nowMs: number = Date.now()): boolean {
  return nowMs > Date.parse(COMPETITION.finalSyncDeadline);
}

/**
 * Upserts step counts for one participant.
 *
 * - Days outside the competition, in the future, or with impossible values are skipped.
 * - Participants (and their phones) may only touch days that are still open (see `oldestOpenDay`); the admin may touch any.
 * - A day the admin has verified can only be changed by the admin.
 * - A phone cannot erase a day or lower a finished one.
 * - Every change to a past day, every typed-in number and every late arrival is recorded in `step_changes`.
 */
export async function writeDays(
  participantId: string,
  inputs: DayInput[],
  source: Source,
  actor: Actor,
  options: {
    nowMs?: number;
    verified?: boolean;
    note?: string;
    /**
     * The numbers come from the device maker's own servers (not a phone the player controls), which may
     * revise a finished day. Such a source may lower a day it wrote itself; a phone may not. Nobody's
     * sync lowers a number another source wrote, so two linked sources cannot see-saw in the ledger.
     */
    authoritative?: boolean;
  } = {},
): Promise<WriteResult> {
  await ensureSchema();
  const q = sql();
  const nowMs = options.nowMs ?? Date.now();
  const today = istDay(nowMs);
  const oldestOpen = oldestOpenDay(today);
  const result: WriteResult = { written: [], skipped: [] };

  // Keep the last value given for each day.
  const byDay = new Map<string, DayInput>();
  for (const input of inputs) byDay.set(input.day, input);

  if (actor !== "admin" && booksClosed(nowMs)) {
    for (const day of byDay.keys()) result.skipped.push({ day, reason: "closed" });
    return result;
  }

  const existing = new Map<string, { steps: number; verified: boolean; source: string }>();
  if (byDay.size) {
    const rows = (await q`select day, steps, verified, source from day_entries where participant_id = ${participantId} and day = any(${[...byDay.keys()]})`) as Row[];
    for (const row of rows) existing.set(String(row.day), { steps: Number(row.steps), verified: Boolean(row.verified), source: String(row.source) });
  }

  const statements = [];
  for (const input of byDay.values()) {
    const steps = Math.round(input.steps);
    // "2026-10-45" looks like a day and sorts like one, but is not one.
    if (!isDay(input.day) || !Number.isFinite(steps) || steps < 0 || steps > COMPETITION.maxStepsPerDay) {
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
      // A phone may add to a finished day (a watch uploading late) but never take steps away from it:
      // a lower number is usually a partial window, not a correction. Real corrections go through the organiser.
      const revisesItself = options.authoritative && before?.source === source;
      if (actor === "sync" && !revisesItself && input.day < today && before && steps < before.steps) {
        result.skipped.push({ day: input.day, reason: "lower" });
        continue;
      }
    }
    // An organiser's number is verified once the day is over. Verifying today would freeze it mid-day.
    const verified = actor === "admin" ? (options.verified ?? true) && input.day < today : false;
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
    } else if (!before && (actor !== "sync" || input.day < addDays(today, -1))) {
      // A first value is logged when a person typed it, or when a phone delivers a day more than a day late.
      statements.push(q`
        insert into step_changes (participant_id, day, old_steps, new_steps, source, actor, note)
        values (${participantId}, ${input.day}, ${null}, ${steps}, ${source}, ${actor}, ${options.note ?? null})`);
    }
    result.written.push({ day: input.day, steps, previous: before?.steps ?? null });
  }

  if (statements.length) await q.transaction(statements);
  return result;
}

export type BucketInput = Slice;

/**
 * Stores slices of a day (hourly buckets, raw Health Connect records, running "midnight until
 * now" totals) and returns the re-summed total of every day they touch.
 *
 * Stored slices never overlap, so no minute is counted twice: see `settle` and `reconcile` in
 * slices.ts for what wins when a payload overlaps itself or what is already stored. A slice
 * missing from a later payload stays, and a zero never overwrites a real count.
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
  const oldestOpen = oldestOpenDay(today);
  const valid = buckets.filter(
    (b) =>
      isDay(b.day) &&
      inCompetition(b.day) &&
      b.day >= oldestOpen &&
      b.startMs <= nowMs + 3_600_000 &&
      b.endMs >= b.startMs &&
      Number.isFinite(b.steps) &&
      b.steps >= 0 &&
      b.steps <= COMPETITION.maxStepsPerDay,
  );
  const incoming = settle(valid);
  if (!incoming.length) return { totals: [], ignored: buckets.length };

  // What is already stored around this payload's time span (open days only; locked days are not touched).
  const from = Math.min(...incoming.map((b) => b.startMs));
  const to = Math.max(...incoming.map((b) => b.endMs));
  const storedRows = (await q`
    select start_at, end_at, day, steps, origin from step_buckets
    where participant_id = ${participantId} and day >= ${oldestOpen}
      and start_at < to_timestamp(${Math.round(to)} / 1000.0) and end_at > to_timestamp(${Math.round(from)} / 1000.0)`) as Row[];
  const stored: Slice[] = storedRows.map((row) => ({
    startMs: new Date(iso(row.start_at)).getTime(),
    endMs: new Date(iso(row.end_at)).getTime(),
    day: String(row.day),
    steps: Number(row.steps),
    origin: row.origin === null ? null : String(row.origin),
  }));

  const { write, remove } = reconcile(incoming, stored);
  const days = [...new Set([...write, ...remove].map((b) => b.day))];
  if (!days.length) return { totals: [], ignored: buckets.length };

  const statements = [];
  if (remove.length) {
    statements.push(q`
      delete from step_buckets b
      using unnest(${remove.map((b) => Math.round(b.startMs))}::bigint[], ${remove.map((b) => Math.round(b.endMs))}::bigint[]) as t(s, e)
      where b.participant_id = ${participantId} and b.start_at = to_timestamp(t.s / 1000.0) and b.end_at = to_timestamp(t.e / 1000.0)`);
  }
  if (write.length) {
    statements.push(q`
      insert into step_buckets (participant_id, start_at, end_at, day, steps, origin)
      select ${participantId}, to_timestamp(s / 1000.0), to_timestamp(e / 1000.0), d, c, o
      from unnest(
        ${write.map((b) => Math.round(b.startMs))}::bigint[],
        ${write.map((b) => Math.round(b.endMs))}::bigint[],
        ${write.map((b) => b.day)}::text[],
        ${write.map((b) => Math.round(b.steps))}::integer[],
        ${write.map((b) => b.origin)}::text[]
      ) as t(s, e, d, c, o)
      on conflict (participant_id, start_at, end_at) do update set
        steps = excluded.steps, origin = coalesce(excluded.origin, step_buckets.origin), updated_at = now()
      where excluded.steps > 0 or step_buckets.steps = 0`);
  }
  statements.push(q`select day, sum(steps)::integer as steps from step_buckets where participant_id = ${participantId} and day = any(${days}) group by day`);
  const results = await q.transaction(statements);
  const sums = results[results.length - 1] as Row[];
  return {
    totals: sums.map((row) => ({ day: String(row.day), steps: Number(row.steps) })),
    ignored: buckets.length - write.length,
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

/**
 * Upserts workouts for one participant. Workouts never change a step total, but the organiser
 * reads them as supporting evidence for big days, so they follow the same clock as steps:
 * nothing in the future, nothing older than the open window, nothing once the books close.
 */
export async function writeWorkouts(participantId: string, workouts: Omit<Workout, "participantId">[], options: { nowMs?: number } = {}): Promise<number> {
  await ensureSchema();
  const q = sql();
  const nowMs = options.nowMs ?? Date.now();
  if (booksClosed(nowMs)) return 0;
  const today = istDay(nowMs);
  const oldestOpen = oldestOpenDay(today);
  const valid = workouts.filter((w) => isDay(w.day) && inCompetition(w.day) && w.day <= today && w.day >= oldestOpen && w.durationMin > 0 && w.durationMin < 24 * 60);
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

/**
 * Marks days as checked against a screenshot (or un-marks them). Admin only.
 * Only finished days can be verified: verifying today would stop the rest of the day from syncing.
 */
export async function setVerified(participantId: string, days: string[], verified: boolean, options: { nowMs?: number } = {}): Promise<number> {
  await ensureSchema();
  const today = istDay(options.nowMs ?? Date.now());
  const rows = (await sql()`
    update day_entries set verified = ${verified}
    where participant_id = ${participantId} and day = any(${days}) and day < ${today}
    returning day`) as Row[];
  return rows.length;
}

/* ─────────────────────────── connections ─────────────────────────── */

export type Provider = "google-health" | "whoop";

export interface Connection {
  participantId: string;
  provider: Provider;
  /** Encrypted at rest; see `seal` / `unseal` in secrets.ts. */
  refreshToken: string;
  connectedAt: string;
  lastSyncAt: string | null;
  lastError: string | null;
  /** When the player agreed that their numbers may be shown to the group, where the provider asks for that. */
  consentedAt: string | null;
}

function toConnection(row: Row): Connection {
  return {
    participantId: String(row.participant_id),
    provider: String(row.provider) as Provider,
    refreshToken: String(row.refresh_token),
    connectedAt: iso(row.connected_at),
    lastSyncAt: row.last_sync_at === null ? null : iso(row.last_sync_at),
    lastError: row.last_error === null ? null : String(row.last_error),
    consentedAt: row.consented_at === null || row.consented_at === undefined ? null : iso(row.consented_at),
  };
}

/**
 * Stores a new connection (or replaces one). `claim` marks it as being synced right now, so a page view
 * cannot start a second sync of it while the caller runs the first one. `consented` records the time
 * the player agreed to share.
 */
export async function saveConnection(
  participantId: string,
  provider: Provider,
  sealedRefreshToken: string,
  options: { claim?: boolean; consented?: boolean } = {},
): Promise<void> {
  await ensureSchema();
  const claim = options.claim ?? false;
  const consented = options.consented ?? false;
  await sql()`
    insert into connections (participant_id, provider, refresh_token, sync_started_at, consented_at)
    values (
      ${participantId}, ${provider}, ${sealedRefreshToken},
      case when ${claim}::boolean then now() end, case when ${consented}::boolean then now() end
    )
    on conflict (participant_id, provider) do update set
      refresh_token = excluded.refresh_token, connected_at = now(), last_error = null, last_sync_at = null,
      sync_started_at = excluded.sync_started_at, consented_at = excluded.consented_at`;
}

/**
 * Swaps in a new refresh token, for providers that issue a new one on every use. Only replaces the token
 * it was refreshed from: if the player reconnected meanwhile, their new connection is kept. Returns
 * whether the swap happened.
 */
export async function rotateRefreshToken(participantId: string, provider: Provider, previousSealed: string, nextSealed: string): Promise<boolean> {
  await ensureSchema();
  const rows = (await sql()`
    update connections set refresh_token = ${nextSealed}
    where participant_id = ${participantId} and provider = ${provider} and refresh_token = ${previousSealed}
    returning participant_id`) as Row[];
  return rows.length > 0;
}

/**
 * Claims one connection for a sync, unless another sync of it is running (claimed within `holdSeconds`
 * and not finished since). Returns the connection, or null when it is busy or gone. Providers whose
 * refresh tokens rotate need this: two refreshes at once make the second fail.
 */
export async function claimConnection(participantId: string, provider: Provider, holdSeconds = 300): Promise<Connection | null> {
  await ensureSchema();
  const rows = (await sql()`
    update connections set sync_started_at = now()
    where participant_id = ${participantId} and provider = ${provider}
      and (
        sync_started_at is null
        or sync_started_at < now() - make_interval(secs => ${holdSeconds})
        or (last_sync_at is not null and last_sync_at >= sync_started_at)
      )
    returning *`) as Row[];
  return rows[0] ? toConnection(rows[0]) : null;
}

/**
 * Hands out the connections that have not been synced (or claimed) for `staleMinutes`, and marks
 * them as claimed in the same statement. Two page views arriving together therefore cannot both
 * start a sync of the same account.
 */
export async function claimStaleConnections(provider: Provider, staleMinutes: number): Promise<Connection[]> {
  await ensureSchema();
  const rows = (await sql()`
    update connections set sync_started_at = now()
    where provider = ${provider}
      and coalesce(greatest(last_sync_at, sync_started_at), 'epoch'::timestamptz) < now() - make_interval(mins => ${staleMinutes})
    returning *`) as Row[];
  return rows.map(toConnection);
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
