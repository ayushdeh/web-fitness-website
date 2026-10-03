import assert from "node:assert/strict";
import { test } from "node:test";

import { IngestError, parsePayload } from "../src/lib/ingest";

test("simple JSON: one day or many", () => {
  const one = parsePayload({ date: "2026-10-03", steps: "12,345" });
  assert.equal(one.format, "simple");
  assert.equal(one.source, "manual");
  assert.deepEqual(one.days.map((d) => [d.day, d.steps]), [["2026-10-03", 12345]]);

  const many = parsePayload({ source: "garmin", days: [{ date: "2026-10-02", steps: 9000, distanceKm: 6.8 }, { date: "2026-10-03", steps: 4000 }] });
  assert.equal(many.source, "garmin");
  assert.equal(many.days.length, 2);
  assert.equal(many.days[0].distanceKm, 6.8);
});

test("the iOS Shortcut: newline-joined values and dates", () => {
  const parsed = parsePayload({ values: "8421\n10233.0", dates: "2026-10-02T00:00:00+05:30\n2026-10-03T00:00:00+05:30" });
  assert.equal(parsed.format, "shortcut");
  assert.equal(parsed.source, "apple-health");
  assert.deepEqual(parsed.days, [{ day: "2026-10-02", steps: 8421 }, { day: "2026-10-03", steps: 10233 }]);
  assert.throws(() => parsePayload({ values: "1\n2", dates: "2026-10-03" }), IngestError);
});

test("Health Auto Export: hourly buckets keep the sender's own calendar day", () => {
  const parsed = parsePayload({
    data: {
      metrics: [
        { name: "step_count", units: "count", data: [
          { qty: 812.4, date: "2026-10-02 23:00:00 +0530", source: "Apple Watch" },
          { qty: 0, date: "2026-10-03 00:00:00 +0530" },
          { qty: 2400, date: "2026-10-03 07:00:00 +0530" },
        ] },
        { name: "Walking + Running Distance", units: "mi", data: [{ qty: 1, date: "2026-10-03 07:00:00 +0530" }] },
        { name: "active_energy", units: "kJ", data: [{ qty: 418.4, date: "2026-10-03 07:00:00 +0530" }] },
      ],
      workouts: [{ id: "W1", name: "Outdoor Walk", start: "2026-10-03 07:05:00 +0530", end: "2026-10-03 07:50:00 +0530", duration: 2700, distance: { qty: 2, units: "km" }, activeEnergyBurned: { qty: 210, units: "kcal" } }],
    },
  });
  assert.equal(parsed.format, "health-auto-export");
  assert.equal(parsed.days.length, 0);
  assert.deepEqual(parsed.buckets.map((b) => [b.day, b.steps]), [["2026-10-02", 812], ["2026-10-03", 0], ["2026-10-03", 2400]]);
  // 23:00 IST on the 2nd is 17:30 UTC on the 2nd.
  assert.equal(new Date(parsed.buckets[0].startMs).toISOString(), "2026-10-02T17:30:00.000Z");
  assert.equal(parsed.buckets[0].origin, "Apple Watch");
  assert.deepEqual(parsed.extras, [{ day: "2026-10-03", distanceKm: 1.6, calories: 100 }]);
  assert.deepEqual(parsed.workouts.map((w) => [w.id, w.type, w.day, w.durationMin, w.distanceKm, w.calories]), [["hae:W1", "walk", "2026-10-03", 45, 2, 210]]);
});

test("Health Auto Export: one point per day at midnight means daily totals", () => {
  const parsed = parsePayload({ data: { metrics: [{ name: "Step Count", units: "count", data: [{ qty: 11022, date: "2026-10-02 00:00:00 +0530" }, { qty: 5310, date: "2026-10-03 00:00:00 +0530" }] }] } });
  assert.equal(parsed.buckets.length, 0);
  assert.deepEqual(parsed.days.map((d) => [d.day, d.steps]), [["2026-10-02", 11022], ["2026-10-03", 5310]]);

  // Someone travelling: the day is the one their phone says it is.
  const abroad = parsePayload({ data: { metrics: [{ name: "step_count", data: [{ qty: 7000, date: "2026-10-03 00:00:00 -0800" }] }] } });
  assert.equal(abroad.days[0].day, "2026-10-03");
});

test("HC Webhook: records are bucketed into IST days and typed-in records are dropped", () => {
  const parsed = parsePayload({
    timestamp: "2026-10-03T12:00:00Z",
    steps: [
      { count: 500, start_time: "2026-10-02T18:00:00.000Z", end_time: "2026-10-02T18:29:00.000Z" }, // 23:30 IST on the 2nd
      { count: 700, start_time: "2026-10-02T18:31:00.000Z", end_time: "2026-10-02T19:00:00.000Z" }, // 00:01 IST on the 3rd
      { count: 9999, start_time: "2026-10-03T05:00:00.000Z", end_time: "2026-10-03T05:10:00.000Z", recording_method: "MANUAL_ENTRY" },
    ],
    exercise: [{ type: "EXERCISE_TYPE_RUNNING", start_time: "2026-10-03T01:00:00.000Z", end_time: "2026-10-03T01:30:00.000Z", duration_seconds: 1800, distance_meters: 5020 }],
  });
  assert.equal(parsed.format, "hc-webhook");
  assert.equal(parsed.source, "health-connect");
  assert.deepEqual(parsed.buckets.map((b) => [b.day, b.steps]), [["2026-10-02", 500], ["2026-10-03", 700]]);
  assert.match(parsed.notes.join(" "), /Ignored 1 manually entered/);
  assert.deepEqual(parsed.workouts.map((w) => [w.type, w.name, w.durationMin, w.distanceKm]), [["run", "Running", 30, 5]]);
});

test("nonsense is rejected with a message a person can act on", () => {
  for (const bad of [null, [], "steps", { foo: 1 }]) {
    assert.throws(() => parsePayload(bad), IngestError);
  }
});
