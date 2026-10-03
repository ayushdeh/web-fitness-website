import { COMPETITION } from "./config";
import {
  TOTAL_DAYS,
  TOTAL_WEEKS,
  dayNumber,
  eachDay,
  istClock,
  phaseOn,
  weekNumber,
  weekRange,
  type Phase,
} from "./dates";
import type { Dataset, DayEntry, Participant, Source, Workout } from "./types";

/**
 * Turns raw day entries into standings and per-player stats. Pure and
 * deterministic: the same dataset always yields the same league.
 *
 * The money rule lives here and nowhere else: rank is total steps, descending.
 */

export interface Rival {
  id: string;
  name: string;
  /** Steps separating the two players (always positive). */
  gap: number;
}

export interface PlayerStats {
  participant: Participant;
  rank: number;
  /** Rank when yesterday ended. Equal to `rank` on day one. */
  prevRank: number;
  /** Places gained since yesterday (negative = dropped). */
  rankDelta: number;
  total: number;
  /** Steps logged so far today (0 outside the competition window). */
  today: number;
  yesterday: number;
  /** Mean over finished days; falls back to today's count on day one. */
  dailyAvg: number;
  /** Mean of the last (up to) seven finished days. */
  recentAvg: number;
  /** Percent change of the last 7 finished days versus the 7 before. Null until there is enough history. */
  momentumPct: number | null;
  best: { day: string; steps: number } | null;
  /** Steps per competition day, index 0 = start date, up to and including today. */
  daily: number[];
  cumulative: number[];
  /** Rank at the end of each day (today's value is the live rank). */
  rankHistory: number[];
  weekTotals: number[];
  currentStreak: number;
  longestStreak: number;
  /** True when a streak is alive but today's goal is not hit yet. */
  streakAtRisk: boolean;
  goalDays: number;
  /** Finished days on which this player out-stepped everyone. */
  crowns: number;
  /** Leading today's (unfinished) daily race. */
  leadsToday: boolean;
  distanceKm: number;
  activeMinutes: number;
  calories: number;
  workouts: Workout[];
  workoutMinutes: number;
  /** Person directly ahead in the table. Null for the leader. */
  ahead: Rival | null;
  /** Person directly behind. Null for last place. */
  behind: Rival | null;
  gapToLeader: number;
  /** Extra steps per remaining day, on top of the leader's own pace, needed to draw level by the end. */
  catchUpPerDay: number;
  projectedTotal: number;
  /** For-fun estimate (0–1) from simulating the rest of the season off recent form. */
  winChance: number;
  lastSyncAt: string | null;
  sources: Source[];
  /** Days on which the entry is above the anomaly threshold and needs proof. */
  flaggedDays: string[];
}

export interface DayWinner {
  day: string;
  participantId: string;
  steps: number;
}

export interface WeekSummary {
  week: number;
  start: string;
  end: string;
  /** "done" | "live" | "upcoming" relative to today. */
  status: "done" | "live" | "upcoming";
  /** Participant ids ordered by steps that week, with their totals. */
  table: { participantId: string; steps: number }[];
  groupSteps: number;
}

export interface League {
  demo: boolean;
  nowMs: number;
  /** IST calendar day of `nowMs`. */
  today: string;
  phase: Phase;
  /** Competition days that have started (start date … today), oldest first. */
  days: string[];
  /** 1-based number of the current day, clamped to 0…TOTAL_DAYS. */
  dayNumber: number;
  totalDays: number;
  /** Full days still to come after today. */
  daysLeft: number;
  /** Fraction of the current IST day already gone (0–1). */
  dayFraction: number;
  potInr: number;
  buyInInr: number;
  dailyGoal: number;
  /** Sorted by rank. */
  players: PlayerStats[];
  /**
   * Ids of everyone level on total steps at the top. Normally one. More than one is a tie:
   * equal totals split the pot, even though the table has to list them in some order.
   * Empty until somebody has a step.
   */
  leaders: string[];
  /**
   * True once the final sync deadline has passed. Between the buzzer on 31 Dec and that
   * moment the season is "finished" but late watch uploads can still change the result.
   */
  final: boolean;
  groupTotal: number;
  groupToday: number;
  dayWinners: DayWinner[];
  weeks: WeekSummary[];
  currentWeek: number;
}

function sum(values: number[]): number {
  let total = 0;
  for (const v of values) total += v;
  return total;
}

function mean(values: number[]): number {
  return values.length ? sum(values) / values.length : 0;
}

function stdev(values: number[]): number {
  if (values.length < 2) return 0;
  const m = mean(values);
  return Math.sqrt(sum(values.map((v) => (v - m) ** 2)) / (values.length - 1));
}

/** Small seeded generator so the win-chance estimate is stable between renders. */
function seeded(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rankOrder(ids: string[], totals: Map<string, number>, names: Map<string, string>): string[] {
  return [...ids].sort((a, b) => {
    const diff = (totals.get(b) ?? 0) - (totals.get(a) ?? 0);
    return diff !== 0 ? diff : (names.get(a) ?? a).localeCompare(names.get(b) ?? b);
  });
}

export function buildLeague(dataset: Dataset): League {
  const { participants, nowMs } = dataset;
  const clock = istClock(nowMs);
  const today = clock.day;
  const phase = phaseOn(today);
  const lastDay = phase === "finished" ? COMPETITION.endDate : today;
  const days = phase === "upcoming" ? [] : eachDay(COMPETITION.startDate, lastDay);
  const live = phase === "live";
  const todayIndex = live ? days.length - 1 : -1;
  /** Number of leading entries in `days` that are finished days. */
  const finishedCount = live ? days.length - 1 : days.length;
  const daysLeft = phase === "upcoming" ? TOTAL_DAYS : phase === "finished" ? 0 : TOTAL_DAYS - dayNumber(today);

  const ids = participants.map((p) => p.id);
  const names = new Map(participants.map((p) => [p.id, p.name]));

  // Index entries by participant and day.
  const entries = new Map<string, Map<string, DayEntry>>();
  for (const id of ids) entries.set(id, new Map());
  for (const entry of dataset.days) {
    if (entry.day < COMPETITION.startDate || entry.day > lastDay) continue;
    entries.get(entry.participantId)?.set(entry.day, entry);
  }

  const daily = new Map<string, number[]>();
  const cumulative = new Map<string, number[]>();
  for (const id of ids) {
    const mine = entries.get(id)!;
    const steps = days.map((d) => mine.get(d)?.steps ?? 0);
    const running: number[] = [];
    let acc = 0;
    for (const s of steps) running.push((acc += s));
    daily.set(id, steps);
    cumulative.set(id, running);
  }

  // Rank at the end of every day.
  const rankHistory = new Map<string, number[]>(ids.map((id) => [id, []]));
  days.forEach((_, i) => {
    const totals = new Map(ids.map((id) => [id, cumulative.get(id)![i]]));
    rankOrder(ids, totals, names).forEach((id, position) => rankHistory.get(id)!.push(position + 1));
  });

  // Daily winners (finished days only; a tie goes to nobody's detriment — every tied player is credited).
  const dayWinners: DayWinner[] = [];
  const crowns = new Map<string, number>(ids.map((id) => [id, 0]));
  for (let i = 0; i < finishedCount; i++) {
    let top = 0;
    for (const id of ids) top = Math.max(top, daily.get(id)![i]);
    if (top <= 0) continue;
    const winners = ids.filter((id) => daily.get(id)![i] === top);
    for (const id of winners) crowns.set(id, crowns.get(id)! + 1);
    dayWinners.push({ day: days[i], participantId: winners[0], steps: top });
  }
  let todayTop = 0;
  if (live) for (const id of ids) todayTop = Math.max(todayTop, daily.get(id)![todayIndex]);

  const totals = new Map(ids.map((id) => [id, sum(daily.get(id)!)]));
  const order = rankOrder(ids, totals, names);
  const leaderTotal = order.length ? totals.get(order[0])! : 0;
  const leaders = leaderTotal > 0 ? order.filter((id) => totals.get(id) === leaderTotal) : [];

  // Win chance: simulate the remaining days from each player's recent mean and spread.
  const winChance = new Map<string, number>(ids.map((id) => [id, 0]));
  if (order.length) {
    if (phase === "finished" || (daysLeft === 0 && clock.dayFraction > 0.999)) {
      // Whoever is level at the top shares it.
      for (const id of leaders) winChance.set(id, 1 / leaders.length);
    } else {
      const form = ids.map((id) => {
        const finished = daily.get(id)!.slice(0, finishedCount).slice(-21);
        const todaySoFar = live ? daily.get(id)![todayIndex] : 0;
        const m = finished.length ? mean(finished) : Math.max(todaySoFar, COMPETITION.dailyGoal * 0.8);
        const sd = finished.length >= 4 ? Math.max(stdev(finished), m * 0.12) : m * 0.3;
        // What is still likely to be added today, on top of the full days left.
        const restOfToday = live ? Math.max(0, m - todaySoFar) * (1 - clock.dayFraction * 0.5) : 0;
        return { id, base: totals.get(id)! + restOfToday, m, sd };
      });
      const rand = seeded(days.length * 7919 + Math.round(leaderTotal));
      const runs = 3000;
      const wins = new Map<string, number>(ids.map((id) => [id, 0]));
      const span = Math.max(daysLeft, 0);
      // How unsure we are about a player's true pace: wide after two days, narrow after forty.
      const paceDoubt = Math.max(0.05, 0.3 / Math.sqrt(finishedCount + 1));
      for (let r = 0; r < runs; r++) {
        let bestId = form[0].id;
        let bestTotal = -Infinity;
        for (const f of form) {
          // Box–Muller draw; the sum of `span` days is ~ Normal(m·span, sd·√span).
          const u = Math.max(rand(), 1e-9);
          const z = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
          // A second draw lets a player's whole form drift, so long seasons stay uncertain.
          const u2 = Math.max(rand(), 1e-9);
          const drift = Math.sqrt(-2 * Math.log(u2)) * Math.cos(2 * Math.PI * rand());
          const total = f.base + f.m * span * (1 + paceDoubt * drift) + f.sd * Math.sqrt(span + (live ? 0.5 : 0)) * z;
          if (total > bestTotal) {
            bestTotal = total;
            bestId = f.id;
          }
        }
        wins.set(bestId, wins.get(bestId)! + 1);
      }
      for (const id of ids) winChance.set(id, wins.get(id)! / runs);
    }
  }

  const workoutsBy = new Map<string, Workout[]>(ids.map((id) => [id, []]));
  for (const workout of dataset.workouts) {
    if (workout.day < COMPETITION.startDate || workout.day > lastDay) continue;
    workoutsBy.get(workout.participantId)?.push(workout);
  }

  const players: PlayerStats[] = order.map((id, position) => {
    const participant = participants.find((p) => p.id === id)!;
    const steps = daily.get(id)!;
    const finished = steps.slice(0, finishedCount);
    const total = totals.get(id)!;
    const todaySteps = live ? steps[todayIndex] : 0;
    const history = rankHistory.get(id)!;
    const rank = position + 1;
    const prevRank = finishedCount > 0 ? history[finishedCount - 1] : rank;

    // Streaks of goal days. Today extends a streak once the goal is hit, but cannot break it until the day ends.
    let longest = 0;
    let run = 0;
    for (const s of finished) {
      run = s >= COMPETITION.dailyGoal ? run + 1 : 0;
      longest = Math.max(longest, run);
    }
    const todayHit = live && todaySteps >= COMPETITION.dailyGoal;
    const currentStreak = run + (todayHit ? 1 : 0);
    longest = Math.max(longest, currentStreak);

    let best: PlayerStats["best"] = null;
    steps.forEach((s, i) => {
      if (s > 0 && (!best || s > best.steps)) best = { day: days[i], steps: s };
    });

    const recent = finished.slice(-7);
    const before = finished.slice(-14, -7);
    const recentAvg = recent.length ? mean(recent) : todaySteps;
    const momentumPct = before.length === 7 && mean(before) > 0 ? ((mean(recent) - mean(before)) / mean(before)) * 100 : null;

    const weekTotals = Array.from({ length: TOTAL_WEEKS }, () => 0);
    steps.forEach((s, i) => (weekTotals[weekNumber(days[i]) - 1] += s));

    const mine = [...entries.get(id)!.values()];
    const myWorkouts = workoutsBy.get(id)!.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    const aheadId = position > 0 ? order[position - 1] : null;
    const behindId = position < order.length - 1 ? order[position + 1] : null;
    const gapToLeader = leaderTotal - total;
    // Days on which ground can still be made up: the rest of today counts as one.
    const daysToPlay = live ? daysLeft + 1 : daysLeft;
    const lastSync = mine.reduce<string | null>((latest, e) => (!latest || e.updatedAt > latest ? e.updatedAt : latest), null);

    return {
      participant,
      rank,
      prevRank,
      rankDelta: prevRank - rank,
      total,
      today: todaySteps,
      yesterday: finished.length ? finished[finished.length - 1] : 0,
      dailyAvg: Math.round(finished.length ? mean(finished) : todaySteps),
      recentAvg: Math.round(recentAvg),
      momentumPct,
      best,
      daily: steps,
      cumulative: cumulative.get(id)!,
      rankHistory: history,
      weekTotals,
      currentStreak,
      longestStreak: longest,
      streakAtRisk: live && run > 0 && !todayHit,
      goalDays: finished.filter((s) => s >= COMPETITION.dailyGoal).length + (todayHit ? 1 : 0),
      crowns: crowns.get(id)!,
      leadsToday: live && todayTop > 0 && todaySteps === todayTop,
      distanceKm: Math.round(sum(mine.map((e) => e.distanceKm ?? 0)) * 10) / 10,
      activeMinutes: sum(mine.map((e) => e.activeMinutes ?? 0)),
      calories: sum(mine.map((e) => e.calories ?? 0)),
      workouts: myWorkouts,
      workoutMinutes: sum(myWorkouts.map((w) => w.durationMin)),
      ahead: aheadId ? { id: aheadId, name: names.get(aheadId)!, gap: totals.get(aheadId)! - total } : null,
      behind: behindId ? { id: behindId, name: names.get(behindId)!, gap: total - totals.get(behindId)! } : null,
      gapToLeader,
      catchUpPerDay: daysToPlay > 0 ? Math.ceil(gapToLeader / daysToPlay) : 0,
      projectedTotal: Math.round(total + recentAvg * daysLeft + (live ? Math.max(0, recentAvg - todaySteps) : 0)),
      winChance: winChance.get(id)!,
      lastSyncAt: lastSync,
      sources: [...new Set(mine.map((e) => e.source))],
      flaggedDays: mine.filter((e) => e.steps >= COMPETITION.anomalySteps).map((e) => e.day).sort(),
    };
  });

  const currentWeek = phase === "upcoming" ? 1 : weekNumber(lastDay);
  const weeks: WeekSummary[] = Array.from({ length: TOTAL_WEEKS }, (_, w) => {
    const { start, end } = weekRange(w + 1);
    const table = players
      .map((p) => ({ participantId: p.participant.id, steps: p.weekTotals[w] }))
      .sort((a, b) => b.steps - a.steps);
    const status: WeekSummary["status"] =
      phase === "upcoming" || start > today ? "upcoming" : end < today || phase === "finished" ? "done" : "live";
    return { week: w + 1, start, end, status, table, groupSteps: sum(table.map((t) => t.steps)) };
  });

  return {
    demo: dataset.demo,
    nowMs,
    today,
    phase,
    days,
    dayNumber: phase === "upcoming" ? 0 : dayNumber(lastDay),
    totalDays: TOTAL_DAYS,
    daysLeft,
    dayFraction: clock.dayFraction,
    potInr: participants.length * COMPETITION.buyInInr,
    buyInInr: COMPETITION.buyInInr,
    dailyGoal: COMPETITION.dailyGoal,
    players,
    leaders,
    final: nowMs > Date.parse(COMPETITION.finalSyncDeadline),
    groupTotal: sum(players.map((p) => p.total)),
    groupToday: sum(players.map((p) => p.today)),
    dayWinners,
    weeks,
    currentWeek,
  };
}

export function playerById(league: League, id: string): PlayerStats | undefined {
  return league.players.find((p) => p.participant.id === id);
}

/** Days since the start on which `a` finished ahead of `b`, and vice versa (finished days only). */
export function headToHead(league: League, a: PlayerStats, b: PlayerStats): { aWins: number; bWins: number } {
  const finished = league.phase === "live" ? league.days.length - 1 : league.days.length;
  let aWins = 0;
  let bWins = 0;
  for (let i = 0; i < finished; i++) {
    if (a.daily[i] > b.daily[i]) aWins++;
    else if (b.daily[i] > a.daily[i]) bWins++;
  }
  return { aWins, bWins };
}
