import { freshnessOf, type Freshness } from "@/components/kit/StickerAvatar";
import { COMPETITION } from "@/lib/config";
import { addDays, formatDay, formatDayLong, weekdayName, type Phase } from "@/lib/dates";
import { timeAgo } from "@/lib/format";
import { currentCup, type Season } from "@/lib/game";

/**
 * The standings as plain data: built on the server from the season, handed to
 * the Leaderboard client island. Nothing here re-ranks anyone: `rows` is
 * league.players in the order the league put them, which is total steps.
 */

/** One of the seven mini heat cells in an expanded row. */
export interface LeaderDay {
  day: string;
  /** "Thu", or "Today" for the day in progress. */
  label: string;
  /** Null for a day that has not started yet. */
  steps: number | null;
}

export interface LeaderRow {
  id: string;
  name: string;
  colorIndex: number;
  /** Season rank: position by total steps. */
  rank: number;
  /** Places gained since yesterday ended. */
  rankDelta: number;
  total: number;
  today: number;
  /** Mean of the last (up to) seven finished days. */
  recentAvg: number;
  gapToLeader: number;
  /** Steps behind the player directly ahead; null for the leader. */
  gapToNext: number | null;
  freshness: Freshness;
  /** "no sync 26h" when the last sync is more than a day old; otherwise null. */
  stale: string | null;
  /** Out in front of today's unfinished daily race. */
  leadsToday: boolean;
  /** Gap to the row above, when this row is one of the tightest chases in the table; otherwise null. */
  closeGap: number | null;
  last7: LeaderDay[];
  catchUpPerDay: number;
  projectedTotal: number;
  /* The for-fun layer: shown only in the expanded row, under the stub. */
  level: number;
  title: string;
  streak: number;
  flameTier: number;
  stickers: number;
  /** This week's cup. */
  cup: {
    place: number;
    /** The score as the rule shows it: "86,420", "9,120 × 7", "118%". */
    display: string;
    medal: "gold" | "silver" | "bronze" | null;
    /** Relay partner's name ("Paisa" when paired with the mascot); null when the rule has no partners. */
    partner: string | null;
  } | null;
}

export interface LeaderboardModel {
  phase: Phase;
  /** Season order: total steps, highest first. */
  rows: LeaderRow[];
  /** Player ids by today's steps. */
  todayOrder: string[];
  /** Player ids in this week's cup order. */
  weekOrder: string[];
  viewerId: string | null;
  /** The player directly ahead of the viewer, and the one directly behind. */
  nemesisId: string | null;
  hunterId: string | null;
  goal: number;
  /** Nobody has a single step yet, so rank 1 is not a lead. */
  allZero: boolean;
  status: {
    chip: string;
    tone: "fire" | "go" | "card";
    /** "5 of 8 synced today" */
    line: string;
    /** "updated 12m ago" */
    updated: string | null;
  };
  /** "Day 3 · Sat 3 Oct" */
  todayLabel: string;
  cup: {
    /** "Week 1 Cup" */
    title: string;
    rule: string;
    text: string;
    /** When the medals are handed out, or that they have been. */
    note: string;
  };
}

/** How many "close" markers the table shows at once; more than this and they stop meaning anything. */
const CLOSE_LIMIT = 3;
const STALE_HOURS = 26;

export function buildLeaderboard(season: Season, viewerId: string | null): LeaderboardModel {
  const { league } = season;
  const { players, phase, nowMs, days } = league;
  const live = phase === "live";
  const me = viewerId ? players.find((p) => p.participant.id === viewerId) : undefined;
  const cup = currentCup(season);
  const nameOf = new Map(players.map((p) => [p.participant.id, p.participant.name]));

  // The tightest chases: the gap to the player ahead is less than the chaser walks in a day.
  const close = new Map<string, number>();
  if (live) {
    players
      .filter((p) => p.ahead !== null && p.total > 0 && p.ahead.gap < p.recentAvg)
      .sort((a, b) => a.ahead!.gap - b.ahead!.gap)
      .slice(0, CLOSE_LIMIT)
      .forEach((p) => close.set(p.participant.id, p.ahead!.gap));
  }

  // The last seven days played; in the first week, the first seven days of the season with the rest still to come.
  const window = days.length >= 7 ? days.slice(-7) : Array.from({ length: 7 }, (_, i) => addDays(COMPETITION.startDate, i));

  const rows: LeaderRow[] = players.map((p) => {
    const id = p.participant.id;
    const game = season.game[id];
    const hoursSinceSync = p.lastSyncAt ? Math.floor((nowMs - new Date(p.lastSyncAt).getTime()) / 3_600_000) : null;
    const stale = !live
      ? null
      : hoursSinceSync === null
        ? league.dayNumber > 1
          ? "no sync yet"
          : null
        : hoursSinceSync >= STALE_HOURS
          ? `no sync ${hoursSinceSync < 72 ? `${hoursSinceSync}h` : `${Math.round(hoursSinceSync / 24)}d`}`
          : null;
    const cupIndex = cup ? cup.rows.findIndex((r) => r.participantId === id) : -1;
    const cupRow = cupIndex >= 0 ? cup.rows[cupIndex] : undefined;

    return {
      id,
      name: p.participant.name,
      colorIndex: p.participant.colorIndex,
      rank: p.rank,
      rankDelta: p.rankDelta,
      total: p.total,
      today: p.today,
      recentAvg: p.recentAvg,
      gapToLeader: p.gapToLeader,
      gapToNext: p.ahead ? p.ahead.gap : null,
      freshness: freshnessOf(p, live),
      stale,
      leadsToday: p.leadsToday,
      closeGap: close.get(id) ?? null,
      last7: window.map((day) => {
        const index = days.indexOf(day);
        return { day, label: live && day === league.today ? "Today" : weekdayName(day), steps: index >= 0 ? p.daily[index] : null };
      }),
      catchUpPerDay: p.catchUpPerDay,
      projectedTotal: p.projectedTotal,
      level: game?.level ?? 1,
      title: game?.title ?? "",
      streak: p.currentStreak,
      flameTier: game?.flame.tier ?? 0,
      stickers: game?.badges.length ?? 0,
      cup: cupRow
        ? {
            place: cupIndex + 1,
            display: cupRow.display,
            medal: cupRow.medal,
            partner: cupRow.partnerId === undefined ? null : cupRow.partnerId === null ? "Paisa" : (nameOf.get(cupRow.partnerId) ?? null),
          }
        : null,
    };
  });

  const latestSync = players.reduce<string | null>((latest, p) => (p.lastSyncAt && (!latest || p.lastSyncAt > latest) ? p.lastSyncAt : latest), null);
  const booksOpen = nowMs <= new Date(COMPETITION.finalSyncDeadline).getTime();
  const status: LeaderboardModel["status"] =
    phase === "live"
      ? { chip: "Provisional", tone: "fire", line: `${season.syncedToday} of ${players.length} synced today`, updated: latestSync ? `updated ${timeAgo(latestSync, nowMs)}` : null }
      : phase === "upcoming"
        ? { chip: "Not started", tone: "card", line: `First steps count from ${formatDay(COMPETITION.startDate)}`, updated: null }
        : booksOpen
          ? { chip: "Provisional", tone: "fire", line: "Late syncs are still being counted", updated: latestSync ? `updated ${timeAgo(latestSync, nowMs)}` : null }
          : { chip: "Final", tone: "go", line: "The books are closed", updated: null };

  return {
    phase,
    rows,
    todayOrder: [...players].sort((a, b) => b.today - a.today || a.rank - b.rank).map((p) => p.participant.id),
    weekOrder: cup ? cup.rows.map((r) => r.participantId).filter((id) => nameOf.has(id)) : players.map((p) => p.participant.id),
    viewerId: me ? me.participant.id : null,
    nemesisId: me?.ahead?.id ?? null,
    hunterId: me?.behind?.id ?? null,
    goal: league.dailyGoal,
    allZero: players.every((p) => p.total === 0),
    status,
    todayLabel: `Day ${league.dayNumber} · ${formatDayLong(league.today)}`,
    cup: {
      title: cup ? `Week ${cup.week} Cup` : "Week Cup",
      rule: cup?.name ?? "",
      text: cup?.text ?? "",
      note: !cup ? "" : cup.status === "done" ? "Medals are final." : cup.status === "upcoming" ? `Starts ${formatDayLong(cup.start)}.` : `Medals are handed out when ${formatDayLong(cup.end)} ends.`,
    },
  };
}
