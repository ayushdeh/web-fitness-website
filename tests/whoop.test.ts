import assert from "node:assert/strict";
import { test } from "node:test";

import { istDayStartMs } from "../src/lib/dates";
import { unseal } from "../src/lib/secrets";
import * as store from "../src/lib/store";
import { connectWhoop, cycleDay, disconnectWhoop, syncAllWhoop, syncWhoop, whoopAuthUrl } from "../src/lib/whoop";

/**
 * The WHOOP sync against a pretend WHOOP and real (in-process) Postgres. It
 * checks our side: the consent link, single-use refresh tokens, paging, how a
 * sleep-to-sleep cycle lands on a day, and failures. It cannot prove WHOOP
 * answers the way its documentation says; connect one real account first.
 */

const calls: { url: string; method: string; body: string; auth: string }[] = [];
/** WHOOP's refresh tokens are single use: only the newest one works. */
let validRefresh = "";
let issued = 0;

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
/** An IST wall-clock time as an ISO instant. */
const ist = (day: string, time: string) => new Date(`${day}T${time}:00+05:30`).toISOString();

interface FakeCycle {
  id: number;
  start: string;
  end?: string;
  step_count: number | null;
}

// One cycle a night, asleep at 11:30pm, for the days 30 Sep to 10 Oct. The night before 7 Oct he
// went to bed at 1:30am, after midnight. On 5 Oct the band was off (no count). 10 Oct is still running.
const nights: { day: string; start: string; steps: number | null }[] = [{ day: "2026-09-30", start: ist("2026-09-29", "23:30"), steps: 9_999 }];
for (let d = 1; d <= 10; d++) {
  const day = `2026-10-${String(d).padStart(2, "0")}`;
  const before = `2026-${d === 1 ? "09-30" : `10-${String(d - 1).padStart(2, "0")}`}`;
  nights.push({ day, start: d === 7 ? ist(day, "01:30") : ist(before, "23:30"), steps: d === 5 ? null : 10_000 + d });
}
let cycles: FakeCycle[] = [];
function resetCycles() {
  cycles = nights.map((night, i) => ({ id: 100 + i, start: night.start, end: nights[i + 1]?.start, step_count: night.steps }));
}
resetCycles();

/** WHOOP pages by 25; the pretend one by 4, so paging is exercised. */
const FAKE_PAGE = 4;
/** Runs while WHOOP is "answering" a cycle request: lets a test act in the middle of a sync. */
let duringCycles: (() => Promise<void>) | null = null;

globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(input);
  const method = init?.method ?? "GET";
  const body = init?.body ? String(init.body) : "";
  const auth = new Headers(init?.headers).get("authorization") ?? "";
  calls.push({ url, method, body, auth });

  if (url === "https://api.prod.whoop.com/oauth/oauth2/token") {
    const form = new URLSearchParams(body);
    if (form.get("grant_type") === "refresh_token" && (form.get("refresh_token") !== validRefresh || form.get("scope") !== "offline")) {
      return json({ error: "invalid_grant", error_description: "The refresh token is invalid." }, 400);
    }
    validRefresh = `refresh-${++issued}`;
    return json({ access_token: `access-${issued}`, refresh_token: validRefresh, expires_in: 3600, token_type: "bearer" });
  }
  if (url.startsWith("https://api.prod.whoop.com/developer/v2/cycle")) {
    if (!auth.startsWith("Bearer access-")) return json({ error: "unauthorized" }, 401);
    if (duringCycles) await duringCycles();
    const query = new URL(url).searchParams;
    const startMs = Date.parse(query.get("start") ?? "1970-01-01T00:00:00Z");
    // Newest first, and anything that started after the start or was still running then.
    const matching = cycles.filter((c) => !c.end || Date.parse(c.end) > startMs).sort((a, b) => b.start.localeCompare(a.start));
    const offset = Number(query.get("nextToken") ?? 0);
    const limit = Math.min(Number(query.get("limit") ?? 10), FAKE_PAGE);
    const page = matching.slice(offset, offset + limit);
    const next = offset + limit < matching.length ? String(offset + limit) : undefined;
    return json({ records: page.map((c) => ({ ...c, user_id: 1, score_state: "SCORED", timezone_offset: "+05:30" })), next_token: next });
  }
  if (url === "https://api.prod.whoop.com/developer/v2/user/access" && method === "DELETE") {
    return new Response(null, { status: 204 });
  }
  return json({ error: "unexpected url" }, 404);
}) as typeof fetch;

// 10 Oct, 5:30pm IST: inside the set-up grace period, so every day of the season so far is open.
const NOW = Date.parse("2026-10-10T12:00:00Z");

test("whoop", async (t) => {
  const { participant } = await store.createParticipant({ name: "Partha" });
  const id = participant.id;
  const stored = async () => {
    const data = await store.loadDataset(NOW);
    return new Map(data.days.filter((d) => d.participantId === id).map((d) => [d.day, d]));
  };

  await t.test("the consent link asks for cycles and offline access, with WHOOP's 8-character state", () => {
    const raw = whoopAuthUrl("https://site.test/api/whoop/callback", "abcd1234");
    const url = new URL(raw);
    assert.equal(url.origin + url.pathname, "https://api.prod.whoop.com/oauth/oauth2/auth");
    assert.equal(url.searchParams.get("response_type"), "code");
    assert.equal(url.searchParams.get("scope"), "read:cycles offline");
    assert.equal(url.searchParams.get("state"), "abcd1234");
    assert.equal(url.searchParams.get("redirect_uri"), "https://site.test/api/whoop/callback");
    assert.ok(!raw.includes("+"), "spaces are sent as %20");
  });

  await t.test("a cycle counts for the day the player wakes up in", () => {
    assert.equal(cycleDay(ist("2026-10-01", "23:30")), "2026-10-02");
    assert.equal(cycleDay(ist("2026-10-03", "01:30")), "2026-10-03");
    assert.equal(cycleDay(ist("2026-10-03", "21:00")), "2026-10-04");
    assert.equal(cycleDay(undefined), null);
    assert.equal(cycleDay("not a time"), null);
  });

  await t.test("connecting stores the refresh token sealed, records consent and holds the connection", async () => {
    const accessToken = await connectWhoop(id, "auth-code", "https://site.test/api/whoop/callback");
    assert.equal(accessToken, "access-1");
    const link = await store.getConnection(id, "whoop");
    assert.ok(link);
    assert.ok(!link.refreshToken.includes("refresh-1"));
    assert.equal(unseal(link.refreshToken), "refresh-1");
    assert.ok(link.consentedAt, "the moment of consent is kept");
    assert.equal(link.lastSyncAt, null);

    // Until the first sync finishes, nothing else may refresh the token.
    calls.length = 0;
    const busy = await syncWhoop(id, { nowMs: NOW });
    assert.equal(busy.busy, true);
    assert.equal(calls.length, 0, "a busy connection is not touched");
  });

  await t.test("the first sync reads the whole season, page by page, and lands each cycle on its day", async () => {
    // The organiser already verified 2 Oct from a screenshot.
    await store.writeDays(id, [{ day: "2026-10-02", steps: 7_777 }], "admin", "admin", { nowMs: NOW });

    calls.length = 0;
    const outcome = await syncWhoop(id, { full: true, claimed: true, accessToken: "access-1", nowMs: NOW });
    assert.equal(outcome.ok, true, outcome.error);
    assert.ok(!calls.some((c) => c.url.includes("/oauth2/token")), "the access token from connecting is used, not a refresh");

    const pages = calls.filter((c) => c.url.includes("/v2/cycle"));
    assert.equal(pages.length, 3, "eleven cycles at four a page");
    // A cycle that counts for 1 Oct starts no earlier than noon on 30 Sep (IST).
    assert.equal(new URL(pages[0].url).searchParams.get("start"), new Date(istDayStartMs("2026-10-01") - 12 * 3_600_000).toISOString());
    assert.equal(new URL(pages[0].url).searchParams.get("limit"), "25");
    assert.equal(new URL(pages[1].url).searchParams.get("nextToken"), "4");

    const days = await stored();
    assert.equal(days.get("2026-10-01")?.steps, 10_001);
    assert.equal(days.get("2026-10-02")?.steps, 7_777, "a verified day is left alone");
    assert.equal(days.get("2026-10-02")?.source, "admin");
    assert.equal(days.get("2026-10-05"), undefined, "a night with no count is left out, not zeroed");
    assert.equal(days.get("2026-10-06")?.steps, 10_006);
    assert.equal(days.get("2026-10-07")?.steps, 10_007, "to bed after midnight still counts for the day he woke up");
    assert.equal(days.get("2026-10-10")?.steps, 10_010, "the running cycle is today");
    assert.equal(days.get("2026-09-30"), undefined);
    for (const [day, entry] of days) if (day !== "2026-10-02") assert.equal(entry.source, "whoop");
    assert.equal(outcome.days, 8);
    assert.equal((await store.getConnection(id, "whoop"))?.lastError, null);
  });

  await t.test("later syncs refresh once, keep the new single-use token, and read the trailing week", async () => {
    calls.length = 0;
    // WHOOP moved 8 Oct's edges after the fact: fewer steps. It is the band's own number, so it stands.
    cycles.find((c) => c.step_count === 10_008)!.step_count = 6_000;
    const outcome = await syncWhoop(id, { nowMs: NOW });
    assert.equal(outcome.ok, true, outcome.error);
    assert.equal(calls.filter((c) => c.url.includes("/oauth2/token")).length, 1);
    assert.equal(unseal((await store.getConnection(id, "whoop"))!.refreshToken), validRefresh, "the rotated token was saved");
    assert.equal(new URL(calls.find((c) => c.url.includes("/v2/cycle"))!.url).searchParams.get("start"), new Date(istDayStartMs("2026-10-02") - 12 * 3_600_000).toISOString());
    assert.equal((await stored()).get("2026-10-08")?.steps, 6_000);

    // And again: the token saved last time is the one that works now.
    const again = await syncWhoop(id, { nowMs: NOW });
    assert.equal(again.ok, true, again.error);
    resetCycles();
  });

  await t.test("WHOOP never lowers a number another source wrote", async () => {
    // Partha typed 15,000 for 9 Oct from the app before the band synced; WHOOP says 10,009.
    await store.writeDays(id, [{ day: "2026-10-09", steps: 15_000 }], "manual", "self", { nowMs: NOW });
    const outcome = await syncWhoop(id, { nowMs: NOW });
    assert.equal(outcome.ok, true, outcome.error);
    const day = (await stored()).get("2026-10-09");
    assert.equal(day?.steps, 15_000);
    assert.equal(day?.source, "manual");
    // A higher WHOOP number still replaces it.
    cycles.find((c) => c.step_count === 10_009)!.step_count = 16_000;
    await syncWhoop(id, { nowMs: NOW });
    assert.equal((await stored()).get("2026-10-09")?.steps, 16_000);
    resetCycles();
  });

  await t.test("a token swap only replaces the token it was refreshed from", async () => {
    const link = (await store.getConnection(id, "whoop"))!;
    assert.equal(await store.rotateRefreshToken(id, "whoop", "some-older-token", "stale"), false);
    assert.equal((await store.getConnection(id, "whoop"))!.refreshToken, link.refreshToken);
  });

  await t.test("the stale check skips fresh connections; the nightly cron syncs everyone", async () => {
    assert.equal((await syncAllWhoop({ staleMinutes: 45 })).length, 0);
    const all = await syncAllWhoop();
    assert.equal(all.length, 1);
    assert.equal(all[0].ok, true, all[0].error);
  });

  await t.test("a dead token is reported on the connection, not thrown", async () => {
    const working = validRefresh;
    validRefresh = "revoked";
    const outcome = await syncWhoop(id, { nowMs: NOW });
    assert.equal(outcome.ok, false);
    assert.match(outcome.error ?? "", /invalid_grant/);
    assert.match((await store.getConnection(id, "whoop"))?.lastError ?? "", /invalid_grant/);
    validRefresh = working;
  });

  await t.test("a disconnect that cannot wait for a stuck sync still revokes", async () => {
    // A sync died holding the link (it is claimed and never finished).
    assert.ok(await store.claimConnection(id, "whoop"));
    calls.length = 0;
    await disconnectWhoop(id, { waitMs: 0 });
    assert.ok(calls.some((c) => c.method === "DELETE"), "WHOOP was asked to revoke access");
    assert.equal(await store.getConnection(id, "whoop"), null);
  });

  await t.test("a sync that finds its link gone mid-way revokes and writes nothing", async () => {
    await connectWhoop(id, "auth-code-2", "https://site.test/api/whoop/callback");
    await store.markSynced(id, "whoop", null);
    const before = (await stored()).get("2026-10-04")?.steps;
    cycles.find((c) => c.step_count === 10_004)!.step_count = 20_000;
    // The player taps Disconnect while WHOOP is answering; the disconnect gives up waiting at once.
    duringCycles = async () => {
      duringCycles = null;
      await disconnectWhoop(id, { waitMs: 0 });
    };
    calls.length = 0;
    const outcome = await syncWhoop(id, { nowMs: NOW });
    assert.equal(outcome.ok, false);
    assert.equal(outcome.error, "disconnected");
    assert.equal((await stored()).get("2026-10-04")?.steps, before, "nothing written after the disconnect");
    assert.ok(calls.some((c) => c.method === "DELETE" && c.auth.startsWith("Bearer access-")), "access was withdrawn");
    assert.equal(await store.getConnection(id, "whoop"), null);
    resetCycles();
  });

  await t.test("disconnecting revokes the site's access on WHOOP and deletes the token", async () => {
    await connectWhoop(id, "auth-code-3", "https://site.test/api/whoop/callback");
    await store.markSynced(id, "whoop", null);
    calls.length = 0;
    await disconnectWhoop(id);
    const revoke = calls.find((c) => c.method === "DELETE");
    assert.ok(revoke, "WHOOP was asked to revoke access");
    assert.equal(revoke.url, "https://api.prod.whoop.com/developer/v2/user/access");
    assert.match(revoke.auth, /^Bearer access-/);
    assert.equal(await store.getConnection(id, "whoop"), null);
    // The steps already synced stay: they were fair at the time.
    assert.equal((await stored()).get("2026-10-01")?.steps, 10_001);
  });
});
