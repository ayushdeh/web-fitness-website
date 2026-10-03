/**
 * Step slices: pieces of a day as phones report them. An hour from Health Auto
 * Export, a raw record from Health Connect, or a running "midnight until now"
 * total from HC Webhook's default mode.
 *
 * The one rule: no minute may be counted twice. A day's total is the sum of
 * its stored slices, so stored slices must never overlap. These pure functions
 * decide what to keep when they would.
 */

export interface Slice {
  startMs: number;
  endMs: number;
  /** IST day the slice starts on. */
  day: string;
  steps: number;
  /** Device or app that recorded it, when the payload says so. */
  origin: string | null;
}

export function sliceKey(slice: Pick<Slice, "startMs" | "endMs">): string {
  return `${Math.round(slice.startMs)}:${Math.round(slice.endMs)}`;
}

function overlaps(a: Slice, b: Slice): boolean {
  return a.startMs < b.endMs && b.startMs < a.endMs;
}

function covers(outer: Slice, inner: Slice): boolean {
  return outer.startMs <= inner.startMs && outer.endMs >= inner.endMs;
}

function hourLong(slice: Slice): boolean {
  return Math.round(slice.endMs - slice.startMs) === 3_600_000;
}

/**
 * Makes one payload consistent with itself.
 *
 * - The same interval twice (a phone and a watch both reporting it): the larger count is kept.
 * - Overlapping intervals (two apps recording the same walk): the larger side is kept, where a
 *   slice competes against the combined count of everything it overlaps.
 */
export function settle(incoming: Slice[]): Slice[] {
  const unique = new Map<string, Slice>();
  for (const slice of incoming) {
    const key = sliceKey(slice);
    const seen = unique.get(key);
    if (!seen || slice.steps > seen.steps) unique.set(key, slice);
  }

  // Finest first, so a coarse record meets the combined count of the fine ones inside it.
  const ordered = [...unique.values()].sort((a, b) => a.endMs - a.startMs - (b.endMs - b.startMs) || a.startMs - b.startMs);
  let accepted: Slice[] = [];
  for (const slice of ordered) {
    const rivals = accepted.filter((kept) => overlaps(kept, slice));
    if (!rivals.length) {
      accepted.push(slice);
      continue;
    }
    const theirs = rivals.reduce((sum, kept) => sum + kept.steps, 0);
    if (slice.steps > theirs) {
      accepted = accepted.filter((kept) => !rivals.includes(kept));
      accepted.push(slice);
    }
  }
  return accepted.sort((a, b) => a.startMs - b.startMs);
}

/**
 * Decides, against what is already stored, which incoming slices to write and which stored
 * slices they replace. `incoming` must already be settled.
 *
 * - Same interval as a stored slice: written (the database keeps the newer value, never a zero over a count).
 * - Overlapping stored slices: the larger side is kept, as in settle(). So a newer "midnight
 *   until now" total supersedes the earlier one; a re-send of something older, the clipped
 *   first day of a 48-hour look-back window, or a stray five-minute record across the edge
 *   of a full hour changes nothing.
 * - A stored slice that covers several incoming ones adding up to more than it holds (a watch's
 *   finer records arriving after the phone's coarse one) gives way to them, so the order of
 *   arrival does not matter.
 * - Whole hours against whole hours is the one case where the newer side wins whatever the
 *   counts: Health Auto Export re-cuts a day on the new time zone's grid after a trip.
 * - An empty slice never removes a real count.
 */
export function reconcile(incoming: Slice[], stored: Slice[]): { write: Slice[]; remove: Slice[] } {
  const write: Slice[] = [];
  const remove = new Map<string, Slice>();
  // Stored slices that have been displaced no longer count as stored.
  const alive = new Map(stored.map((slice) => [sliceKey(slice), slice]));

  // Stored slices that lose to the combined count of the incoming slices inside them.
  for (const kept of stored) {
    const key = sliceKey(kept);
    const inside = incoming.filter((slice) => sliceKey(slice) !== key && covers(kept, slice));
    if (inside.length > 1 && inside.reduce((sum, slice) => sum + slice.steps, 0) > kept.steps) {
      remove.set(key, kept);
      alive.delete(key);
    }
  }

  for (const slice of incoming) {
    const key = sliceKey(slice);
    const rivals = [...alive.values()].filter((kept) => sliceKey(kept) !== key && overlaps(kept, slice));
    if (!rivals.length) {
      write.push(slice);
      continue;
    }
    if (slice.steps === 0) continue;
    const regrid = hourLong(slice) && rivals.every(hourLong);
    if (!regrid && slice.steps <= rivals.reduce((sum, kept) => sum + kept.steps, 0)) continue;
    for (const rival of rivals) {
      const rivalKey = sliceKey(rival);
      remove.set(rivalKey, rival);
      alive.delete(rivalKey);
    }
    write.push(slice);
  }
  return { write, remove: [...remove.values()] };
}
