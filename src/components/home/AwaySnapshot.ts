/**
 * The "while you were away" memory: what the table looked like on this browser's
 * last visit, kept in localStorage, and how the viewer's place has changed since.
 * Everything here runs in the browser only, and never throws: a blocked or
 * corrupted store simply means there is nothing to compare with.
 */

/** The table at the last visit: `{ day, rows: [{ id, rank, total }] }`. */
export const SEEN_KEY = "wa:lastSeen";
/** The IST day on which this browser last spent its one interrupting moment. */
export const HYPE_KEY = "wa:hypeDay";

/** The least this file needs to know about a player's place in the table. */
export interface Standing {
  id: string;
  rank: number;
  total: number;
}

export interface Snapshot {
  /** IST day the standings were for. */
  day: string;
  rows: Standing[];
}

/** What happened to the viewer since the snapshot. */
export interface AwayMoment<Row extends Standing> {
  /** "ko": somebody passed the viewer. "leapfrog": the viewer did the passing. */
  kind: "ko" | "leapfrog";
  me: Row;
  /** The passer now closest ahead, or the passed player now closest behind. */
  other: Row;
  /** Steps between the two right now. */
  gap: number;
  /** The viewer's rank in the snapshot. */
  wasRank: number;
}

export function readStore(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStore(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Private mode or a full store: the recap just will not appear next time.
  }
}

function isStanding(value: unknown): value is Standing {
  if (typeof value !== "object" || value === null) return false;
  const row = value as Record<string, unknown>;
  return typeof row.id === "string" && typeof row.rank === "number" && Number.isFinite(row.rank) && typeof row.total === "number" && Number.isFinite(row.total);
}

export function readSnapshot(): Snapshot | null {
  const raw = readStore(SEEN_KEY);
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) return null;
    const { day, rows } = value as { day?: unknown; rows?: unknown };
    if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !Array.isArray(rows)) return null;
    return { day, rows: rows.filter(isStanding) };
  } catch {
    return null;
  }
}

export function writeSnapshot(day: string, rows: Standing[]): void {
  writeStore(SEEN_KEY, JSON.stringify({ day, rows: rows.map(({ id, rank, total }) => ({ id, rank, total })) }));
}

/**
 * Compares the snapshot with the table now. Returns null unless the snapshot is from an
 * earlier day and the viewer's place among the same people has changed.
 *
 * Only players present in both tables are compared, so somebody joining or leaving the
 * league is never mistaken for an overtake.
 */
export function diffStandings<Row extends Standing>(snapshot: Snapshot | null, rows: Row[], viewerId: string, today: string): AwayMoment<Row> | null {
  if (!snapshot || snapshot.day >= today) return null;
  const before = new Map(snapshot.rows.map((row) => [row.id, row]));
  const me = rows.find((row) => row.id === viewerId);
  const meBefore = before.get(viewerId);
  if (!me || !meBefore) return null;

  const passedMe: Row[] = [];
  const passedByMe: Row[] = [];
  for (const row of rows) {
    const was = before.get(row.id);
    if (!was || row.id === viewerId) continue;
    if (was.rank > meBefore.rank && row.rank < me.rank) passedMe.push(row);
    else if (was.rank < meBefore.rank && row.rank > me.rank) passedByMe.push(row);
  }
  // Passed by one and past another leaves the viewer where they were: nothing to announce.
  if (passedMe.length === passedByMe.length) return null;

  if (passedMe.length > passedByMe.length) {
    const other = passedMe.reduce((closest, row) => (row.rank > closest.rank ? row : closest));
    return { kind: "ko", me, other, gap: Math.max(0, other.total - me.total), wasRank: meBefore.rank };
  }
  const other = passedByMe.reduce((closest, row) => (row.rank < closest.rank ? row : closest));
  return { kind: "leapfrog", me, other, gap: Math.max(0, me.total - other.total), wasRank: meBefore.rank };
}
