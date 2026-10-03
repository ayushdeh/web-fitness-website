/**
 * What a typed number does to the table, worked out in the browser on every keystroke.
 * Mirrors the money rule in lib/league.ts: rank is total steps, descending, ties broken by name.
 */

export interface Standing {
  id: string;
  name: string;
  total: number;
}

export interface Impact {
  /** Typed value minus what is already logged for that day. */
  delta: number;
  newTotal: number;
  oldRank: number;
  newRank: number;
  /** Players overtaken (delta up) or let through (delta down), nearest first. */
  crossed: string[];
  /** Whoever is directly ahead after the change, and by how much. Null when the viewer is first. */
  ahead: { name: string; gap: number } | null;
  /** Whoever is directly behind after the change. Null when the viewer is last or alone. */
  behind: { name: string; gap: number } | null;
}

function outranks(a: Standing, b: Standing): boolean {
  return a.total !== b.total ? a.total > b.total : a.name.localeCompare(b.name) < 0;
}

/**
 * @param standings every player's season total as the server last saw it
 * @param viewerId  the signed-in player
 * @param before    what is already logged for the chosen day
 * @param typed     the day's new total
 */
export function impactOf(standings: Standing[], viewerId: string, before: number, typed: number): Impact | null {
  const me = standings.find((s) => s.id === viewerId);
  if (!me) return null;
  const others = standings.filter((s) => s.id !== viewerId);
  const delta = typed - before;
  const after: Standing = { ...me, total: me.total + delta };

  const aheadBefore = others.filter((o) => outranks(o, me));
  const aheadAfter = others.filter((o) => outranks(o, after));
  const oldRank = aheadBefore.length + 1;
  const newRank = aheadAfter.length + 1;

  const crossed =
    newRank < oldRank
      ? aheadBefore.filter((o) => !aheadAfter.includes(o)).sort((a, b) => a.total - b.total)
      : aheadAfter.filter((o) => !aheadBefore.includes(o)).sort((a, b) => b.total - a.total);

  const nextAhead = [...aheadAfter].sort((a, b) => a.total - b.total)[0];
  const nextBehind = others.filter((o) => !aheadAfter.includes(o)).sort((a, b) => b.total - a.total)[0];

  return {
    delta,
    newTotal: after.total,
    oldRank,
    newRank,
    crossed: crossed.map((o) => o.name),
    ahead: nextAhead ? { name: nextAhead.name, gap: nextAhead.total - after.total } : null,
    behind: nextBehind ? { name: nextBehind.name, gap: after.total - nextBehind.total } : null,
  };
}

/** "Kabir", "Kabir and Rhea", "3 players". */
export function nameList(names: string[]): string {
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.length} players`;
}

export type PadKey = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "00" | "back";

/** Strips everything but digits and leading zeros: "0012" becomes "12", "000" becomes "0". */
export function cleanDigits(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  return digits.replace(/^0+(?=\d)/, "");
}

/** The entry after one key press. A press that would go past `max` is ignored. */
export function applyKey(digits: string, key: PadKey, max: number): string {
  if (key === "back") return digits.slice(0, -1);
  const next = cleanDigits(digits + key);
  return Number(next) > max ? digits : next;
}
