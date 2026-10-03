import assert from "node:assert/strict";
import { test } from "node:test";

import { buildSeason } from "../src/lib/game";
import { parsePayload } from "../src/lib/ingest";
import { readState, seal, signState, unseal } from "../src/lib/secrets";
import * as store from "../src/lib/store";

/**
 * The storage layer against real Postgres (PGlite, in process; see preload.mjs).
 * The steps run in order and share one database, like a short season.
 *
 * "Now" is 20 Oct 2026, 17:30 IST: past the set-up grace period, so the
 * three-day lock applies and the oldest day a phone may write is 17 Oct.
 */
const NOW = Date.parse("2026-10-20T12:00:00Z");
const sync = { nowMs: NOW };

test("storage", async (t) => {
  await store.ensureSchema();
  await store.ensureSchema();

  let ayushKey = "";

  await t.test("players: slugs, colours, keys", async () => {
    const a = await store.createParticipant({ name: "Ayush", device: "Apple Watch", tagline: "Organiser" });
    const b = await store.createParticipant({ name: "Rhea K" });
    const c = await store.createParticipant({ name: "Ayush" });
    assert.deepEqual([a.participant.id, b.participant.id, c.participant.id], ["ayush", "rhea-k", "ayush-2"]);
    assert.equal(new Set([a.participant.colorIndex, b.participant.colorIndex, c.participant.colorIndex]).size, 3);

    assert.equal((await store.participantByKey(a.key))?.id, "ayush");
    assert.equal(await store.participantByKey("x".repeat(32)), null);

    const rotated = await store.rotateKey("ayush");
    assert.equal(await store.participantByKey(a.key), null, "the old key stops working");
    assert.equal((await store.participantByKey(rotated!))?.id, "ayush");
    ayushKey = rotated!;

    assert.equal((await store.updateParticipant("ayush", { tagline: "New line" }))?.device, "Apple Watch");
  });

  await t.test("a phone can write open days only", async () => {
    const result = await store.writeDays(
      "ayush",
      [
        { day: "2026-10-20", steps: 4000 },
        { day: "2026-10-19", steps: 12000, distanceKm: 9.1 },
        { day: "2026-10-16", steps: 9000 }, // locked
        { day: "2026-10-21", steps: 1 }, // tomorrow
        { day: "2026-09-30", steps: 5 }, // before the season
        { day: "2026-10-18", steps: 250000 }, // absurd
      ],
      "apple-health",
      "sync",
      sync,
    );
    assert.deepEqual(result.written.map((w) => w.day).sort(), ["2026-10-19", "2026-10-20"]);
    assert.deepEqual(result.skipped.map((s) => s.reason).sort(), ["future", "invalid", "locked", "outside-competition"]);
  });

  await t.test("during the set-up grace period a phone can backfill from 1 Oct", async () => {
    const result = await store.writeDays("rhea-k", [{ day: "2026-10-01", steps: 7000 }], "health-connect", "sync", { nowMs: Date.parse("2026-10-08T12:00:00Z") });
    assert.equal(result.written.length, 1);
  });

  await t.test("today's top-ups are routine; changes to past days are logged", async () => {
    const topUp = await store.writeDays("ayush", [{ day: "2026-10-20", steps: 6500 }], "apple-health", "sync", sync);
    assert.equal(topUp.written[0].previous, 4000);
    assert.equal((await store.listChanges()).length, 0);

    const empty = await store.writeDays("ayush", [{ day: "2026-10-19", steps: 0 }], "apple-health", "sync", sync);
    assert.equal(empty.skipped[0].reason, "empty", "an empty sync cannot erase a real count");

    await store.writeDays("ayush", [{ day: "2026-10-19", steps: 12500 }], "apple-health", "sync", sync);
    const [change] = await store.listChanges();
    assert.deepEqual([change.participantId, change.day, change.oldSteps, change.newSteps, change.actor], ["ayush", "2026-10-19", 12000, 12500, "sync"]);
  });

  await t.test("typed-in numbers are always logged", async () => {
    const result = await store.writeDays("rhea-k", [{ day: "2026-10-18", steps: 15000 }], "manual", "self", sync);
    assert.equal(result.written.length, 1);
    const [change] = await store.listChanges();
    assert.deepEqual([change.participantId, change.oldSteps, change.newSteps, change.source, change.actor], ["rhea-k", null, 15000, "manual", "self"]);
  });

  await t.test("the organiser can write any day, and verified days are theirs alone", async () => {
    const locked = await store.writeDays("ayush", [{ day: "2026-10-02", steps: 11111 }], "admin", "admin", { ...sync, note: "Screenshot checked" });
    assert.equal(locked.written.length, 1);

    await store.writeDays("ayush", [{ day: "2026-10-19", steps: 13000 }], "admin", "admin", { ...sync, note: "Verified against Health" });
    const blocked = await store.writeDays("ayush", [{ day: "2026-10-19", steps: 99 }], "apple-health", "sync", sync);
    assert.equal(blocked.skipped[0].reason, "verified");
    assert.ok((await store.listChanges()).some((c) => c.note === "Verified against Health" && c.actor === "admin"));
  });

  await t.test("the books close after the final deadline", async () => {
    const late = await store.writeDays("ayush", [{ day: "2026-12-31", steps: 5000 }], "apple-health", "sync", { nowMs: Date.parse("2027-01-04T00:00:00Z") });
    assert.equal(late.skipped[0].reason, "closed");
    const inTime = await store.writeDays("ayush", [{ day: "2026-12-31", steps: 5000 }], "apple-health", "sync", { nowMs: Date.parse("2027-01-02T00:00:00Z") });
    assert.equal(inTime.written.length, 1);
    assert.equal(store.booksClosed(Date.parse("2027-01-03T18:29:00Z")), false);
    assert.equal(store.booksClosed(Date.parse("2027-01-03T18:30:00Z")), true);
  });

  await t.test("hourly buckets: summed per day, never zeroed, locked days ignored", async () => {
    const payload = parsePayload({
      data: {
        metrics: [
          { name: "step_count", units: "count", data: [
            { qty: 1000, date: "2026-10-19 08:00:00 +0530" },
            { qty: 2500.4, date: "2026-10-19 18:00:00 +0530" },
            { qty: 700, date: "2026-10-20 07:00:00 +0530", source: "Watch" },
            { qty: 300, date: "2026-10-15 07:00:00 +0530" }, // locked
          ] },
        ],
      },
    });
    const first = await store.writeBuckets("ayush-2", payload.buckets, sync);
    assert.equal(first.ignored, 1);
    assert.equal(first.totals.find((d) => d.day === "2026-10-19")?.steps, 3500);
    assert.equal(first.totals.find((d) => d.day === "2026-10-20")?.steps, 700);

    const second = await store.writeBuckets("ayush-2", [{ ...payload.buckets[0], steps: 0 }, { ...payload.buckets[1], steps: 2600 }], sync);
    assert.equal(second.totals.find((d) => d.day === "2026-10-19")?.steps, 3600, "the zero is ignored, the correction is kept");

    await store.writeBuckets("ayush-2", [{ startMs: Date.parse("2026-10-20T03:30:00Z"), endMs: Date.parse("2026-10-20T04:30:00Z"), day: "2026-10-20", steps: 15000, origin: null }], sync);
    assert.ok((await store.listSuspectBuckets()).some((b) => b.participantId === "ayush-2" && b.steps === 15000), "15,000 steps in an hour is listed for review");
  });

  await t.test("workouts upsert and cannot be taken over", async () => {
    const payload = parsePayload({ steps: [], exercise: [{ type: "EXERCISE_TYPE_RUNNING", start_time: "2026-10-19T01:00:00Z", end_time: "2026-10-19T01:30:00Z", duration_seconds: 1800, distance_meters: 5000 }] });
    const mine = payload.workouts.map((w) => ({ ...w, source: payload.source }));
    assert.equal(await store.writeWorkouts("rhea-k", mine), 1);
    assert.equal(await store.writeWorkouts("rhea-k", mine.map((w) => ({ ...w, name: "Renamed" }))), 1);
    await store.writeWorkouts("ayush", mine.map((w) => ({ ...w, name: "Hijack" })));
    const { workouts } = await store.loadDataset(NOW);
    assert.deepEqual(workouts.map((w) => [w.participantId, w.name]), [["rhea-k", "Renamed"]]);
  });

  await t.test("provider tokens are sealed and OAuth state is tamper-evident", async () => {
    await store.saveConnection("rhea-k", "google-health", seal("refresh-token-abc"));
    await store.markSynced("rhea-k", "google-health", null);
    const connection = await store.getConnection("rhea-k", "google-health");
    assert.ok(connection && !connection.refreshToken.includes("refresh-token"));
    assert.equal(unseal(connection.refreshToken), "refresh-token-abc");
    assert.notEqual(connection.lastSyncAt, null);

    assert.equal(readState(signState("rhea-k")), "rhea-k");
    assert.equal(readState(signState("rhea-k").replace("rhea", "ayush")), null);
    assert.equal(readState(signState("rhea-k", -5)), null, "expired state is refused");

    await store.markSynced("rhea-k", "google-health", "invalid_grant");
    assert.equal((await store.listConnections("google-health"))[0].lastError, "invalid_grant");
  });

  await t.test("a steps-only update keeps distance; the season builds from database rows", async () => {
    await store.writeDays("rhea-k", [{ day: "2026-10-19", steps: 8000, distanceKm: 6.2, calories: 300 }], "health-connect", "sync", sync);
    await store.writeDays("rhea-k", [{ day: "2026-10-19", steps: 8400 }], "health-connect", "sync", sync);
    assert.equal(await store.setVerified("rhea-k", ["2026-10-18", "2026-10-19"], true), 2);

    const dataset = await store.loadDataset(NOW);
    const day = dataset.days.find((d) => d.participantId === "rhea-k" && d.day === "2026-10-19")!;
    assert.equal(day.steps, 8400);
    assert.ok(day.distanceKm !== null && Math.abs(day.distanceKm - 6.2) < 0.01);
    assert.equal(day.verified, true);
    assert.match(day.updatedAt, /^\d{4}-\d\d-\d\dT/);

    const season = buildSeason(dataset);
    assert.equal(season.league.players.length, 3);
    assert.equal(season.league.potInr, 15000);
    assert.ok(season.league.players[0].total > 0);
  });

  await t.test("removing a player removes everything of theirs", async () => {
    assert.equal(await store.removeParticipant("ayush-2"), true);
    assert.equal((await store.loadDataset(NOW)).participants.length, 2);
    assert.equal((await store.listSuspectBuckets()).length, 0);
    assert.equal((await store.participantByKey(ayushKey))?.id, "ayush");
  });
});
