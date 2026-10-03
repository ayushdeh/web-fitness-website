"use client";

/** One player's place in the table, small enough to keep in localStorage. */
export interface StandingRow {
  id: string;
  name: string;
  colorIndex: number;
  rank: number;
  total: number;
}

export interface WhileYouWereAwayProps {
  /** The table as it stands now, in rank order. */
  rows: StandingRow[];
  /** The signed-in player, or null for a spectator (then nothing is shown). */
  viewerId: string | null;
  /** IST day the standings are for; used to show the recap at most once a day. */
  today: string;
}

/** The "while you were away" recap sheet: who passed you, or whom you passed, since your last visit. */
export function WhileYouWereAway(props: WhileYouWereAwayProps) {
  void props;
  return null;
}
