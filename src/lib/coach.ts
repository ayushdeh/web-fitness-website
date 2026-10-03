import { addDays, formatDay, istClock } from "./dates";
import { formatSteps } from "./format";
import { walkingTime, type Season } from "./game";
import type { League, PlayerStats } from "./league";

/**
 * "Where do I stand, and what do I do today?" in one sentence, plus the
 * numbers behind it. Also decides what Paisa says and how he feels about it.
 */

export type HuntStatus = "closing" | "holding" | "slipping";

export interface Rivalry {
  player: PlayerStats;
  gap: number;
  /** The gap as walking time, e.g. "about 34 min". */
  minutes: string;
  /** From the viewer's point of view: is this gap moving in their favour over the last three closed days? */
  status: HuntStatus;
  /** Closed days the viewer out-stepped this rival, out of the days both have played. */
  ledger: { won: number; of: number };
}

export interface Coaching {
  /** The one sentence. */
  sentence: string;
  /** Steps still to walk today to hit the target (0 when done). */
  remaining: number;
  todayTarget: number;
  /** How the target was worked out, shown behind "How is this calculated?". */
  maths: string;
  /** When the viewer passes their nemesis at current paces. */
  catchLine: string | null;
  nemesis: Rivalry | null;
  hunter: Rivalry | null;
  /** Steps left to keep the streak alive today; null when there is nothing at risk. */
  streakToKeep: number | null;
}

/** Days on which ground can still be made up, counting what is left of today. */
function daysToPlay(league: League): number {
  return league.phase === "live" ? league.daysLeft + 1 : Math.max(league.daysLeft, 1);
}

function closedCount(league: League): number {
  return league.phase === "live" ? league.days.length - 1 : league.days.length;
}

/** Positive gap = `ahead` is in front. Compares the gap now with the gap three closed days ago. */
function hunt(league: League, behind: PlayerStats, ahead: PlayerStats, viewerIsBehind: boolean): HuntStatus {
  const closed = closedCount(league);
  if (closed < 4) return "holding";
  const gapNow = ahead.total - behind.total;
  const then = closed - 4;
  const gapThen = ahead.cumulative[then] - behind.cumulative[then];
  const change = gapNow - gapThen;
  if (Math.abs(change) <= 500) return "holding";
  const shrinking = change < 0;
  return shrinking === viewerIsBehind ? "closing" : "slipping";
}

function ledger(league: League, me: PlayerStats, other: PlayerStats): Rivalry["ledger"] {
  const closed = closedCount(league);
  let won = 0;
  for (let i = 0; i < closed; i++) if (me.daily[i] > other.daily[i]) won++;
  return { won, of: closed };
}

export function coachFor(league: League, me: PlayerStats): Coaching {
  const byId = new Map(league.players.map((p) => [p.participant.id, p]));
  const leader = league.players[0];
  const aheadPlayer = me.ahead ? byId.get(me.ahead.id)! : null;
  const behindPlayer = me.behind ? byId.get(me.behind.id)! : null;
  const left = daysToPlay(league);
  const goal = league.dailyGoal;
  const pace = (p: PlayerStats) => (p.recentAvg > 0 ? p.recentAvg : goal);

  const nemesis: Rivalry | null = aheadPlayer
    ? { player: aheadPlayer, gap: me.ahead!.gap, minutes: walkingTime(me.ahead!.gap), status: hunt(league, me, aheadPlayer, true), ledger: ledger(league, me, aheadPlayer) }
    : null;
  const hunter: Rivalry | null = behindPlayer
    ? { player: behindPlayer, gap: me.behind!.gap, minutes: walkingTime(me.behind!.gap), status: hunt(league, behindPlayer, me, false), ledger: ledger(league, me, behindPlayer) }
    : null;

  let todayTarget: number;
  let maths: string;
  if (me.rank === 1) {
    // Defend: match the hunter's pace minus the cushion spread over the days left.
    todayTarget = behindPlayer ? Math.max(goal, Math.ceil(pace(behindPlayer) - me.behind!.gap / left)) : goal;
    maths = behindPlayer
      ? `${behindPlayer.participant.name}'s 7-day pace ${formatSteps(pace(behindPlayer))} − your lead ${formatSteps(me.behind!.gap)} ÷ ${left} days = ${formatSteps(todayTarget)} a day keeps you clear.`
      : "Nobody is chasing. Enjoy it.";
  } else {
    todayTarget = Math.max(goal, Math.ceil(pace(leader) + me.gapToLeader / left));
    maths = `${leader.participant.name}'s 7-day pace ${formatSteps(pace(leader))} + gap ${formatSteps(me.gapToLeader)} ÷ ${left} days = ${formatSteps(todayTarget)} a day to draw level by the buzzer.`;
  }
  const remaining = Math.max(0, todayTarget - me.today);

  let sentence: string;
  if (leader.total === 0) {
    // Nobody has a step on the board yet: there is no gap to talk about.
    sentence = league.phase === "upcoming" ? "The season has not started. Stretch." : "Nobody is on the board yet. First steps in take the lead.";
  } else if (league.phase === "finished") {
    const level = league.leaders.includes(me.participant.id);
    const shared = league.leaders.length > 1;
    if (!league.final) {
      // The buzzer has gone but late watch uploads are still allowed, so nothing is official yet.
      sentence = level
        ? `You ${shared ? "are level at the top" : "lead"} at the buzzer. Late syncs are still open, so it is not official yet.`
        : `#${me.rank} at the buzzer, ${formatSteps(me.gapToLeader)} behind. Late syncs are still open.`;
    } else if (level) {
      sentence = shared ? "Level at the top. You split the jackpot." : "You did it. The jackpot is yours.";
    } else {
      sentence = `Final position: #${me.rank}. ${formatSteps(me.gapToLeader)} short of the jackpot.`;
    }
  } else if (league.phase === "upcoming") {
    sentence = "The season has not started. Stretch.";
  } else if (me.rank === 1) {
    sentence = remaining > 0 && hunter ? `Walk ${formatSteps(remaining)} more today to stay out of ${hunter.player.participant.name}'s reach.` : hunter ? `You are #1 and done for today. ${hunter.player.participant.name} is not.` : "You are #1. Keep walking.";
  } else if (nemesis && nemesis.gap + 1 <= 3000) {
    sentence = `Pass ${nemesis.player.participant.name} right now with ${formatSteps(nemesis.gap + 1)} steps (${walkingTime(nemesis.gap + 1)}).`;
  } else if (remaining > 0) {
    sentence = `Walk ${formatSteps(remaining)} more today to stay on catch-up pace.`;
  } else {
    sentence = `Today's target is done. Every extra step eats into ${leader.participant.name}'s lead.`;
  }

  let catchLine: string | null = null;
  if (nemesis && league.phase === "live") {
    const closing = pace(me) - pace(nemesis.player);
    if (closing > 0) {
      const days = Math.ceil(nemesis.gap / closing);
      catchLine = days <= league.daysLeft ? `At this pace you pass ${nemesis.player.participant.name} around ${formatDay(addDays(league.today, days))}.` : "Not before the buzzer at this pace.";
    } else {
      catchLine = "Not before the buzzer at this pace.";
    }
  }

  const streakToKeep = league.phase === "live" && me.streakAtRisk ? Math.max(0, goal - me.today) : null;

  return { sentence, remaining, todayTarget, maths, catchLine, nemesis, hunter, streakToKeep };
}

export type Mood = "smug" | "hype" | "panic" | "wink" | "sleepy" | "ko";

/** "Rhea", or "Rhea and Kabir" when the top is tied (equal totals split the pot). */
export function winnerNames(league: League): string {
  const names = league.players.filter((p) => league.leaders.includes(p.participant.id)).map((p) => p.participant.name);
  if (names.length <= 1) return names[0] ?? "Nobody";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** The headline for a finished season: provisional until the final sync deadline passes. */
export function resultLine(league: League): string {
  const winners = winnerNames(league);
  if (!league.leaders.length) return "Nobody walked. The jackpot stays put.";
  const shared = league.leaders.length > 1;
  if (!league.final) return `${winners} ${shared ? "are level" : "leads"} at the buzzer`;
  return shared ? `${winners} split the jackpot` : `${winners} takes the jackpot`;
}

/** What Paisa says in the hero. First matching condition wins. */
export function paisaHeroLine(season: Season, viewerId: string | null): { mood: Mood; text: string } {
  const { league } = season;
  const leader = league.players[0];
  const second = league.players[1];
  if (!leader || leader.total === 0 || league.phase === "upcoming") return { mood: "sleepy", text: "Nobody has walked yet. I could get used to this." };
  if (league.phase === "finished") {
    const winners = winnerNames(league);
    if (!league.final) return { mood: "panic", text: `Buzzer has gone. ${winners} in front. Late syncs can still catch me.` };
    return { mood: "ko", text: league.leaders.length > 1 ? `${winners} caught me together. Split me fairly.` : `${winners} caught me. It was a good run.` };
  }
  const lead = second ? leader.total - second.total : leader.total;
  const closed = closedCount(league);
  const leaderChanged = closed >= 2 && leader.rankHistory[closed - 1] === 1 && leader.rankHistory[closed - 2] !== 1;
  const hour = istClock(league.nowMs).hour;

  if (league.daysLeft === 0) return { mood: "panic", text: `Last day. ${leader.participant.name} can smell me.` };
  if (league.daysLeft < 7) return { mood: "panic", text: `${league.daysLeft + 1} days left. ${leader.participant.name} can smell me.` };
  if (leaderChanged) return { mood: "panic", text: `New leader: ${leader.participant.name}. I need to sit down.` };
  if (viewerId && leader.participant.id === viewerId) return { mood: "wink", text: "You are holding me. Do not drop me." };
  if (second && lead < 2000) return { mood: "hype", text: `${leader.participant.name} leads by ${formatSteps(lead)}. This is getting spicy.` };
  if (season.syncedToday === 0 && hour < 12) return { mood: "sleepy", text: "Nobody has walked yet today. I could get used to this." };
  return { mood: "smug", text: `${leader.participant.name} leads by ${formatSteps(lead)}. Come and get me.` };
}

/** Paisa's face on the viewer's own card: reads the clock and how close they are to 10,000. */
export function paisaMoodFor(league: League, me: PlayerStats): Mood {
  if (league.phase !== "live") return me.rank === 1 ? "wink" : "smug";
  const hour = istClock(league.nowMs).hour;
  const goal = league.dailyGoal;
  if (me.today >= goal) return "hype";
  if (hour < 12) return "smug";
  if (hour < 18) return me.today < goal / 2 ? "sleepy" : "smug";
  if (hour < 21) return "wink";
  return me.currentStreak >= 3 && me.streakAtRisk ? "panic" : "sleepy";
}
