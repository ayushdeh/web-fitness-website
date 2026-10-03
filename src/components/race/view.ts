import type { PaisaMood } from "@/components/kit/Paisa";
import { COMPETITION } from "@/lib/config";
import { addDays, competitionDays, formatDay, weekNumber } from "@/lib/dates";
import { formatSteps } from "@/lib/format";
import type { Season } from "@/lib/game";
import type { League, PlayerStats } from "@/lib/league";

import type { RaceView, Racer } from "./model";

/** Builds the plain, serialisable view-model the Race page's client islands share. Runs on the server. */

/** A racer's pace for projections: their 7-day average, or the daily goal before any day has closed. */
function paceOf(league: League, player: PlayerStats): number {
  return player.recentAvg > 0 ? player.recentAvg : league.dailyGoal;
}

/** Where a racer finishes if they hold their pace: the full days left, plus whatever of today is still unwalked. */
function projectedTotal(league: League, player: PlayerStats): number {
  const pace = paceOf(league, player);
  return Math.round(player.total + pace * league.daysLeft + (league.phase === "live" ? Math.max(0, pace - player.today) : 0));
}

/** When this racer gets past the one directly ahead, if both hold their 7-day pace. */
function passLine(league: League, player: PlayerStats, byId: Map<string, PlayerStats>, isViewer: boolean): string {
  if (league.phase === "upcoming") return "The season has not started. Stretch.";
  if (league.phase === "finished") {
    // Equal totals at the top share the pot, and nothing is official until the late-sync deadline passes.
    const level = league.leaders.includes(player.participant.id);
    const shared = league.leaders.length > 1;
    if (!league.final) return level ? `${shared ? "Level at the top" : "In front"} at the buzzer. Late syncs are still open.` : `#${player.rank} at the buzzer, ${formatSteps(player.gapToLeader)} behind. Late syncs are still open.`;
    if (level) return shared ? "Finished level at the top. The jackpot is split." : isViewer ? "Finished first. The jackpot is yours." : "Finished first. The jackpot is theirs.";
    return `Finished #${player.rank}, ${formatSteps(player.gapToLeader)} short of the jackpot.`;
  }
  if (league.groupTotal === 0) return "Nobody has logged a step yet. The track is wide open.";
  if (!player.ahead) {
    if (!player.behind) return "Out in front. Nobody left to pass.";
    return player.behind.gap === 0 ? `Level with ${player.behind.name} at the front.` : `Leading by ${formatSteps(player.behind.gap)}. Nobody left to pass.`;
  }
  const ahead = byId.get(player.ahead.id);
  const closing = ahead ? paceOf(league, player) - paceOf(league, ahead) : 0;
  if (closing > 0) {
    const days = Math.ceil(player.ahead.gap / closing);
    if (days <= league.daysLeft) return `Passes ${player.ahead.name} around ${formatDay(addDays(league.today, days))}.`;
  }
  return "Not before the buzzer at this pace.";
}

/** Paisa runs just ahead of the leader: smug with a cushion, panicking once the chaser is within a day's walk. */
function paisaMood(league: League): PaisaMood {
  const [first, second] = league.players;
  if (league.phase === "finished") return "ko";
  if (league.phase === "upcoming" || !first || first.total === 0) return "sleepy";
  if (second && first.total - second.total < second.recentAvg) return "panic";
  return "smug";
}

export function buildRaceView(season: Season, viewerId: string | null): RaceView {
  const { league } = season;
  const live = league.phase === "live";
  const byId = new Map(league.players.map((p) => [p.participant.id, p]));
  const viewer = viewerId ? byId.get(viewerId) : undefined;

  const racers: Racer[] = league.players.map((player) => {
    const isViewer = player.participant.id === viewer?.participant.id;
    return {
      id: player.participant.id,
      name: player.participant.name,
      colorIndex: player.participant.colorIndex,
      rank: player.rank,
      total: player.total,
      today: live ? player.today : null,
      recentAvg: player.recentAvg,
      projected: projectedTotal(league, player),
      cumulative: player.cumulative,
      isViewer,
      vsViewer: viewer && !isViewer ? player.total - viewer.total : null,
      chasing: live && player.ahead ? { name: player.ahead.name, gap: player.ahead.gap } : null,
      passLine: passLine(league, player, byId, isViewer),
    };
  });

  const weekSizes: number[] = [];
  for (const day of competitionDays()) {
    const week = weekNumber(day) - 1;
    weekSizes[week] = (weekSizes[week] ?? 0) + 1;
  }

  return {
    racers,
    days: league.days,
    phase: league.phase,
    totalDays: league.totalDays,
    daysLeft: league.daysLeft,
    startDate: COMPETITION.startDate,
    weekSizes,
    act: season.act,
    paisaMood: paisaMood(league),
    viewerId: viewer ? viewer.participant.id : null,
  };
}
