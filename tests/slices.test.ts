import assert from "node:assert/strict";
import { test } from "node:test";

import { istDay } from "../src/lib/dates";
import { reconcile, settle, type Slice } from "../src/lib/slices";

/** A slice from two ISO instants. */
function slice(start: string, end: string, steps: number, origin: string | null = null): Slice {
  const startMs = Date.parse(start);
  return { startMs, endMs: Date.parse(end), day: istDay(startMs), steps, origin };
}

const total = (slices: Slice[]) => slices.reduce((sum, s) => sum + s.steps, 0);

/** Applies a payload to a store the way writeBuckets does, and returns the new store. */
function apply(stored: Slice[], payload: Slice[]): Slice[] {
  const { write, remove } = reconcile(settle(payload), stored);
  const gone = new Set(remove.map((s) => `${s.startMs}:${s.endMs}`));
  const next = new Map(stored.filter((s) => !gone.has(`${s.startMs}:${s.endMs}`)).map((s) => [`${s.startMs}:${s.endMs}`, s]));
  for (const s of write) {
    const key = `${s.startMs}:${s.endMs}`;
    const before = next.get(key);
    // The database keeps the newer value for the same interval, but never a zero over a count.
    if (!before || s.steps > 0 || before.steps === 0) next.set(key, s);
  }
  return [...next.values()];
}

test("a payload that repeats or overlaps itself is settled to one count per minute", () => {
  // The same ten minutes from a phone and a watch: the larger count, once.
  const same = settle([slice("2026-10-20T05:00:00Z", "2026-10-20T05:10:00Z", 500, "phone"), slice("2026-10-20T05:00:00Z", "2026-10-20T05:10:00Z", 480, "watch")]);
  assert.equal(total(same), 500);

  // Two apps recording the same walk on slightly different boundaries.
  const walk = settle([slice("2026-10-20T05:00:00Z", "2026-10-20T05:10:00Z", 600), slice("2026-10-20T05:02:00Z", "2026-10-20T05:12:00Z", 580)]);
  assert.equal(total(walk), 600);

  // One coarse record against two fine ones that add up to more: the finer pair is kept.
  const nested = settle([
    slice("2026-10-20T05:00:00Z", "2026-10-20T06:00:00Z", 900),
    slice("2026-10-20T05:00:00Z", "2026-10-20T05:30:00Z", 500),
    slice("2026-10-20T05:30:00Z", "2026-10-20T06:00:00Z", 600),
  ]);
  assert.equal(total(nested), 1100);

  // Hours that merely touch do not overlap.
  const hours = settle([slice("2026-10-20T05:30:00Z", "2026-10-20T06:30:00Z", 1000), slice("2026-10-20T06:30:00Z", "2026-10-20T07:30:00Z", 2000)]);
  assert.equal(total(hours), 3000);
});

test("HC Webhook's running day totals replace each other instead of adding up", () => {
  // Default mode: one record per day from local midnight until "now", carrying the day so far.
  const midnight = "2026-10-19T18:30:00Z"; // 00:00 IST on 20 Oct
  let store: Slice[] = [];
  store = apply(store, [slice(midnight, "2026-10-20T04:30:00Z", 1000)]);
  store = apply(store, [slice(midnight, "2026-10-20T06:30:00Z", 2500)]);
  store = apply(store, [slice(midnight, "2026-10-20T08:30:00Z", 4000)]);
  assert.equal(total(store), 4000, "not 1,000 + 2,500 + 4,000");

  // After midnight the closed day arrives in full.
  store = apply(store, [slice(midnight, "2026-10-20T18:30:00Z", 9000)]);
  assert.equal(total(store), 9000);

  // Two days later the 48-hour look-back clips the day to its last few hours: already covered, so ignored.
  store = apply(store, [slice("2026-10-20T12:00:00Z", "2026-10-20T18:30:00Z", 3000)]);
  assert.equal(total(store), 9000);

  // An older running total sent again changes nothing.
  store = apply(store, [slice(midnight, "2026-10-20T06:30:00Z", 2500)]);
  assert.equal(total(store), 9000);
});

test("hours cut on a new time zone's grid replace the old grid's, so a trip does not double a day", () => {
  // India: hours start on the half hour in UTC.
  let store = apply([], [slice("2026-10-20T01:30:00Z", "2026-10-20T02:30:00Z", 1000), slice("2026-10-20T02:30:00Z", "2026-10-20T03:30:00Z", 2000)]);
  assert.equal(total(store), 3000);

  // Dubai: the same morning re-sent on whole hours, plus 400 new steps.
  store = apply(store, [
    slice("2026-10-20T01:00:00Z", "2026-10-20T02:00:00Z", 500),
    slice("2026-10-20T02:00:00Z", "2026-10-20T03:00:00Z", 1500),
    slice("2026-10-20T03:00:00Z", "2026-10-20T04:00:00Z", 1400),
  ]);
  assert.equal(total(store), 3400, "Health says 3,400; the old code stored 6,400");
});

test("an empty slice never removes a real count, and a re-send is harmless", () => {
  const hour = slice("2026-10-20T05:30:00Z", "2026-10-20T06:30:00Z", 1200);
  let store = apply([], [hour]);
  store = apply(store, [{ ...hour, steps: 0 }]);
  assert.equal(total(store), 1200);
  store = apply(store, [slice("2026-10-20T05:00:00Z", "2026-10-20T06:00:00Z", 0)]);
  assert.equal(total(store), 1200);
  store = apply(store, [hour, hour]);
  assert.equal(total(store), 1200);
  store = apply(store, [{ ...hour, steps: 1500 }]);
  assert.equal(total(store), 1500, "a later value for the same hour replaces it");
});
