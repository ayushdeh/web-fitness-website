import "server-only";

import { COMPETITION } from "./config";
import { addDays, istDay, istDayStartMs } from "./dates";
import type { SyncOutcome } from "./google-health";
import { seal, unseal } from "./secrets";
import {
  claimConnection,
  claimStaleConnections,
  getConnection,
  listConnections,
  markSynced,
  removeConnection,
  rotateRefreshToken,
  saveConnection,
  writeDays,
  type Connection,
  type DayInput,
} from "./store";

/**
 * WHOOP API v2: the server pulls the band's own step count, with the player's
 * consent, so nothing has to run on their phone.
 *
 * WHOOP counts steps per physiological cycle, which runs from falling asleep to
 * falling asleep again, not midnight to midnight. A cycle belongs to the day the
 * player wakes up in, which is how the WHOOP app labels it too. Steps taken after
 * midnight but before bed therefore count for the day before, as they do in the app.
 *
 * Refresh tokens are single use: every refresh hands back a new one and retires
 * the old. So a connection is claimed before it is refreshed (two refreshes at
 * once would leave it dead), and the new token is saved before anything else.
 *
 * Endpoint shapes follow WHOOP's OpenAPI document as of October 2026. Run one
 * real account through it before trusting it with the leaderboard.
 */

const AUTH_URL = "https://api.prod.whoop.com/oauth/oauth2/auth";
const TOKEN_URL = "https://api.prod.whoop.com/oauth/oauth2/token";
const API = "https://api.prod.whoop.com/developer";
const REVOKE_URL = `${API}/v2/user/access`;
/** read:cycles carries the step count; offline is what makes WHOOP hand back a refresh token. */
const SCOPE = "read:cycles offline";
/** Days re-read on every sync: WHOOP can still move a cycle's edges a few days later. */
const TRAILING_DAYS = 8;
/** The most cycles WHOOP returns per page. */
const PAGE_SIZE = 25;
/** 200 cycles: more than a whole season, so a full sync is never cut short. */
const MAX_PAGES = 8;
const TIMEOUT_MS = 15_000;
const HOUR_MS = 3_600_000;
/**
 * A cycle counts for the day it is in 12 hours after it starts. Asleep at 11pm or 2am, that lands
 * on the day the player wakes up, and it does not move when the cycle later ends.
 */
const ANCHOR_MS = 12 * HOUR_MS;

export interface WhoopOutcome extends SyncOutcome {
  /** Another sync of this connection was already running, so this one left it alone. */
  busy?: boolean;
}

export function whoopConfigured(): boolean {
  return Boolean(process.env.WHOOP_CLIENT_ID && process.env.WHOOP_CLIENT_SECRET);
}

/** `state` must be exactly 8 characters: WHOOP rejects anything else. */
export function whoopAuthUrl(redirectUri: string, state: string): string {
  const params = new URLSearchParams({
    response_type: "code",
    client_id: process.env.WHOOP_CLIENT_ID!,
    redirect_uri: redirectUri,
    scope: SCOPE,
    state,
  });
  // Spaces as %20 rather than "+": the scope list is the one value with a space in it.
  return `${AUTH_URL}?${params.toString().replace(/\+/g, "%20")}`;
}

interface Tokens {
  access_token: string;
  refresh_token?: string;
}

async function tokenRequest(body: Record<string, string>): Promise<Tokens> {
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.WHOOP_CLIENT_ID!,
      client_secret: process.env.WHOOP_CLIENT_SECRET!,
      ...body,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const json = (await response.json().catch(() => ({}))) as Record<string, string>;
  if (!response.ok || !json.access_token) {
    throw new Error(`WHOOP token error: ${json.error ?? response.status}${json.error_description ? ` (${json.error_description})` : ""}`);
  }
  return json as unknown as Tokens;
}

/**
 * Finishes the OAuth round trip and stores the (encrypted) refresh token, with the moment the
 * player agreed to share. The connection comes back claimed, and the access token is returned so
 * the first sync can use it without spending a refresh.
 */
export async function connectWhoop(participantId: string, code: string, redirectUri: string): Promise<string> {
  const tokens = await tokenRequest({ grant_type: "authorization_code", code, redirect_uri: redirectUri });
  if (!tokens.refresh_token) throw new Error("WHOOP did not return a refresh token. The app must ask for the offline scope.");
  await saveConnection(participantId, "whoop", seal(tokens.refresh_token), { claim: true, consented: true });
  return tokens.access_token;
}

/** A fresh access token, saving the refresh token WHOOP swaps in before doing anything with it. */
async function refresh(connection: Connection): Promise<string> {
  const tokens = await tokenRequest({ grant_type: "refresh_token", refresh_token: unseal(connection.refreshToken), scope: "offline" });
  if (tokens.refresh_token) await rotateRefreshToken(connection.participantId, "whoop", connection.refreshToken, seal(tokens.refresh_token));
  return tokens.access_token;
}

async function api<T>(accessToken: string, path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: { authorization: `Bearer ${accessToken}`, accept: "application/json", ...init?.headers },
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`WHOOP ${response.status} on ${path.split("?")[0]}${response.status === 429 ? " (rate limited)" : ""}: ${text.slice(0, 200)}`);
  }
  return (await response.json()) as T;
}

interface Cycle {
  id?: number;
  start?: string;
  end?: string;
  step_count?: number | null;
}

interface CyclePage {
  records?: Cycle[];
  next_token?: string;
}

/** Every cycle that started at or after `startMs`, or was still running then. */
async function cycles(accessToken: string, startMs: number): Promise<Cycle[]> {
  const out: Cycle[] = [];
  let nextToken = "";
  for (let page = 0; page < MAX_PAGES; page++) {
    const query = new URLSearchParams({ limit: String(PAGE_SIZE), start: new Date(startMs).toISOString() });
    if (nextToken) query.set("nextToken", nextToken);
    const data = await api<CyclePage>(accessToken, `/v2/cycle?${query}`);
    out.push(...(data.records ?? []));
    if (!data.next_token) break;
    nextToken = data.next_token;
  }
  return out;
}

/** The day a cycle counts for (see ANCHOR_MS), or null when it has no usable start. */
export function cycleDay(start: string | undefined): string | null {
  const startMs = Date.parse(start ?? "");
  return Number.isNaN(startMs) ? null : istDay(startMs + ANCHOR_MS);
}

/** Daily step totals for [from, to], inclusive. Cycles with no step count (band not worn) are left out, not zeroed. */
function dailySteps(found: Cycle[], from: string, to: string): DayInput[] {
  const totals = new Map<string, number>();
  for (const cycle of found) {
    const day = cycleDay(cycle.start);
    const steps = cycle.step_count;
    if (!day || day < from || day > to || typeof steps !== "number" || !Number.isFinite(steps) || steps < 0) continue;
    // Two cycles on one day (a very short night) both count for it.
    totals.set(day, (totals.get(day) ?? 0) + steps);
  }
  return [...totals].map(([day, steps]) => ({ day, steps })).sort((a, b) => a.day.localeCompare(b.day));
}

/**
 * Pulls one participant's steps. `full` re-reads the whole season instead of the trailing week.
 * `claimed` says the caller already holds the connection (see claimConnection); otherwise this
 * claims it, and leaves it alone if another sync has it. `accessToken` skips the refresh.
 */
export async function syncWhoop(
  participantId: string,
  options: { full?: boolean; claimed?: boolean; accessToken?: string; nowMs?: number } = {},
): Promise<WhoopOutcome> {
  const none = { participantId, days: 0, workouts: 0 };
  let connection: Connection | null;
  try {
    connection = await getConnection(participantId, "whoop");
    if (!connection) return { ...none, ok: false, error: "not connected" };
    if (!options.claimed) {
      connection = await claimConnection(participantId, "whoop");
      if (!connection) return { ...none, ok: true, busy: true };
    }
  } catch (error) {
    return { ...none, ok: false, error: error instanceof Error ? error.message : String(error) };
  }

  try {
    const accessToken = options.accessToken ?? (await refresh(connection));

    const nowMs = options.nowMs ?? Date.now();
    const today = istDay(nowMs);
    const last = today > COMPETITION.endDate ? COMPETITION.endDate : today;
    if (last < COMPETITION.startDate) {
      await markSynced(participantId, "whoop", null);
      return { ...none, ok: true };
    }
    const trailing = addDays(today, -TRAILING_DAYS);
    const from = options.full || !connection.lastSyncAt || trailing < COMPETITION.startDate ? COMPETITION.startDate : trailing;

    // A cycle that counts for `from` starts no earlier than noon the day before.
    const found = await cycles(accessToken, istDayStartMs(from) - ANCHOR_MS);

    // The player may have disconnected while this ran. Then their steps are not written, and the
    // access token in hand withdraws the site's access (the disconnect could not: this sync had the link).
    if (!(await getConnection(participantId, "whoop"))) {
      await revoke(accessToken).catch(() => undefined);
      return { ...none, ok: false, error: "disconnected" };
    }

    // WHOOP's numbers are the band's own, revised on WHOOP's side, so a lower one for a day WHOOP wrote is a correction and is kept.
    const written = await writeDays(participantId, dailySteps(found, from, last), "whoop", "sync", { nowMs, authoritative: true });

    await markSynced(participantId, "whoop", null);
    return { ...none, ok: true, days: written.written.length };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await markSynced(participantId, "whoop", message).catch(() => undefined);
    return { ...none, ok: false, error: message };
  }
}

/** Syncs every WHOOP connection, one at a time (WHOOP allows 100 calls a minute for the whole app). */
export async function syncAllWhoop(options: { full?: boolean; staleMinutes?: number } = {}): Promise<WhoopOutcome[]> {
  if (!whoopConfigured()) return [];
  const outcomes: WhoopOutcome[] = [];
  if (options.staleMinutes) {
    // The page-view top-up claims stale connections atomically, so a burst of visits starts one pass, not many.
    for (const connection of await claimStaleConnections("whoop", options.staleMinutes)) {
      outcomes.push(await syncWhoop(connection.participantId, { full: options.full, claimed: true }));
    }
  } else {
    for (const connection of await listConnections("whoop")) outcomes.push(await syncWhoop(connection.participantId, { full: options.full }));
  }
  return outcomes;
}

/** Asks WHOOP to withdraw the site's access for the member this token belongs to. */
async function revoke(accessToken: string): Promise<void> {
  const response = await fetch(REVOKE_URL, {
    method: "DELETE",
    headers: { authorization: `Bearer ${accessToken}` },
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok && response.status !== 404) throw new Error(`WHOOP answered ${response.status}`);
}

/** How long a disconnect waits for a running sync to let go of the link, so it can revoke cleanly. */
const DISCONNECT_WAIT_MS = 12_000;

/** Forgets the connection, and asks WHOOP to revoke the site's access. `waitMs` is for tests. */
export async function disconnectWhoop(participantId: string, options: { waitMs?: number } = {}): Promise<void> {
  let connection: Connection | null = null;
  if (whoopConfigured()) {
    // A running sync holds the link for a few seconds: wait for it rather than refresh alongside it.
    for (const giveUpAt = Date.now() + (options.waitMs ?? DISCONNECT_WAIT_MS); ; ) {
      connection = await claimConnection(participantId, "whoop");
      if (connection || Date.now() >= giveUpAt) break;
      await new Promise((resolve) => setTimeout(resolve, 1_000));
    }
    // Still held: a sync is slow or died holding it. The link is going anyway, so try regardless. If the sync
    // refreshes first, this attempt fails, and the sync revokes when it finds the link gone.
    connection ??= await getConnection(participantId, "whoop");
  }
  if (connection) {
    try {
      await revoke(await refresh(connection));
    } catch (error) {
      // Already revoked on WHOOP's side, or WHOOP is down: the token is deleted below either way.
      console.warn(`[whoop] revoke for ${participantId} skipped:`, error);
    }
  }
  await removeConnection(participantId, "whoop");
}
