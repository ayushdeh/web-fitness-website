import assert from "node:assert/strict";
import { test } from "node:test";

import { addDays, istDay } from "../src/lib/dates";
import { connectGoogle, googleAuthUrl, syncAllGoogle, syncGoogle } from "../src/lib/google-health";
import * as store from "../src/lib/store";

/**
 * The Google Health sync against a pretend Google and real (in-process) Postgres.
 * This checks our side of the conversation: request shapes, the 90-day limit,
 * missing days, token failures. It cannot prove Google answers the way its
 * documentation says; connect one real account before relying on it.
 */

const calls: { url: string; body: string }[] = [];
let tokensRevoked = false;

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
const two = (n: number) => String(n).padStart(2, "0");

// Steps of 10,000 + day-of-month for every day asked for, except the 5th, which "never synced".
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(input);
  const body = init?.body ? String(init.body) : "";
  calls.push({ url, body });

  if (url.startsWith("https://oauth2.googleapis.com/token")) {
    if (tokensRevoked) return json({ error: "invalid_grant", error_description: "Token has been expired or revoked." }, 400);
    return json({ access_token: "access-123", refresh_token: body.includes("authorization_code") ? "refresh-xyz" : undefined, expires_in: 3600 });
  }
  if (url.includes("/steps/dataPoints:dailyRollUp")) {
    const { range } = JSON.parse(body);
    const start = `${range.start.year}-${two(range.start.month)}-${two(range.start.day)}`;
    const end = `${range.end.year}-${two(range.end.month)}-${two(range.end.day)}`;
    const points = [];
    for (let day = start; day < end; day = addDays(day, 1)) {
      const [year, month, d] = day.split("-").map(Number);
      if (d === 5) continue;
      points.push({ civilStartTime: { year, month, day: d }, steps: { countSum: String(10000 + d) } });
    }
    return json({ rollupDataPoints: points });
  }
  if (url.includes("/exercise/dataPoints")) {
    return json({
      dataPoints: [
        { name: "users/me/dataTypes/exercise/dataPoints/abc", exercise: { exerciseType: "RUNNING", displayName: "Morning Run", interval: { startTime: "2026-10-02T01:00:00Z", endTime: "2026-10-02T01:40:00Z" }, activeDuration: "2280s", metricsSummary: { distanceMillimeters: "6200000", caloriesKcal: 410 } } },
        { name: "users/me/dataTypes/exercise/dataPoints/def", exercise: { exerciseType: "WALKING", interval: { startTime: "2026-10-03T12:00:00Z", endTime: "2026-10-03T12:30:00Z" } } },
      ],
    });
  }
  return json({ error: "unexpected url" }, 404);
}) as typeof fetch;

test("google health", async (t) => {
  const { participant } = await store.createParticipant({ name: "Meera" });
  const id = participant.id;

  await t.test("the consent link asks for offline, read-only fitness access", () => {
    const url = new URL(googleAuthUrl("https://site.test/api/google/callback", "state-1"));
    assert.equal(url.searchParams.get("access_type"), "offline");
    assert.equal(url.searchParams.get("prompt"), "consent");
    assert.equal(url.searchParams.get("state"), "state-1");
    assert.match(url.searchParams.get("scope")!, /googlehealth\.activity_and_fitness\.readonly$/);
  });

  await t.test("connecting stores the refresh token sealed", async () => {
    await connectGoogle(id, "auth-code", "https://site.test/api/google/callback");
    const stored = await store.getConnection(id, "google-health");
    assert.ok(stored && !stored.refreshToken.includes("refresh-xyz"));
  });

  await t.test("a full sync asks from 1 Oct in chunks of at most 90 days and stores what comes back", async () => {
    calls.length = 0;
    const outcome = await syncGoogle(id, { full: true });
    assert.equal(outcome.ok, true, outcome.error);

    const rollups = calls.filter((c) => c.url.includes("dailyRollUp")).map((c) => JSON.parse(c.body).range);
    assert.deepEqual(rollups[0].start, { year: 2026, month: 10, day: 1 });
    for (const range of rollups) {
      const span = (Date.UTC(range.end.year, range.end.month - 1, range.end.day) - Date.UTC(range.start.year, range.start.month - 1, range.start.day)) / 86_400_000;
      assert.ok(span >= 1 && span <= 90, `range of ${span} days`);
    }

    const data = await store.loadDataset(Date.now());
    const days = data.days.filter((d) => d.participantId === id);
    assert.ok(days.length > 0 || istDay(Date.now()) > "2027-01-03", "something was stored while the season is open");
    for (const day of days) {
      assert.equal(day.source, "google-health");
      assert.equal(day.steps, 10000 + Number(day.day.slice(8)));
      assert.notEqual(day.day.slice(8), "05", "a day Google did not report is left alone, not zeroed");
    }
    assert.deepEqual(
      data.workouts.map((w) => [w.type, w.name, w.durationMin, w.distanceKm, w.calories]).sort(),
      [["run", "Morning Run", 38, 6.2, 410], ["walk", "Walking", 30, null, null]],
    );
  });

  await t.test("the stale check skips fresh connections; the daily cron syncs everyone", async () => {
    assert.equal((await syncAllGoogle({ staleMinutes: 45 })).length, 0);
    const all = await syncAllGoogle();
    assert.equal(all.length, 1);
    assert.equal(all[0].ok, true);
  });

  await t.test("a revoked token is reported on the connection, not thrown", async () => {
    tokensRevoked = true;
    const outcome = await syncGoogle(id);
    assert.equal(outcome.ok, false);
    assert.match(outcome.error ?? "", /invalid_grant/);
    assert.match((await store.getConnection(id, "google-health"))?.lastError ?? "", /invalid_grant/);
  });
});
