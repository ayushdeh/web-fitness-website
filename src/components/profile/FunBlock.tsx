import { Award, Medal, Trophy, type LucideIcon } from "lucide-react";

import { Flame } from "@/components/kit/glyphs";
import { IconCoin } from "@/components/kit/ui";
import { formatDayLong } from "@/lib/dates";
import { formatSteps } from "@/lib/format";
import { FLAME_TIERS, MAX_LEVEL, type PlayerGame, type Season } from "@/lib/game";
import type { PlayerStats } from "@/lib/league";

import { N, Numerals } from "./bits";
import { Meter } from "./Meter";
import { MEDAL_LABEL } from "./types";

interface FunBlockProps {
  season: Season;
  player: PlayerStats;
  game: PlayerGame;
  isYou: boolean;
}

const MEDAL_ICON: Record<keyof typeof MEDAL_LABEL, LucideIcon> = { gold: Trophy, silver: Medal, bronze: Award };

/**
 * XP, streak and Week Cup medals in one card. None of it touches the pot,
 * which is why the section that holds this card wears the FOR FUN stub.
 */
export function FunBlock({ season, player, game, isYou }: FunBlockProps) {
  const { league } = season;
  const name = player.participant.name;
  const maxed = game.level >= MAX_LEVEL;
  const xpToNext = Math.max(0, game.xpForNext - game.xpIntoLevel);

  const streak = player.currentStreak;
  const nextAt = game.flame.nextAt;
  const nextTier = nextAt ? FLAME_TIERS.find((t) => t.at === nextAt) : undefined;
  const toKeep = league.phase === "live" && player.streakAtRisk ? Math.max(0, league.dailyGoal - player.today) : null;

  const decided = season.cups.filter((cup) => cup.status === "done").length;
  const openCup = season.cups.find((cup) => cup.status !== "done");

  return (
    <div className="plate pad stack !gap-5">
      {/* XP */}
      <div className="stack !gap-2">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <p className="name">
            <span className="num text-[22px]">Lv {game.level}</span>
            <span className="mx-1.5 text-text-2" aria-hidden="true">
              ·
            </span>
            {game.title}
          </p>
          <p className="num num-sm text-text-2">{formatSteps(game.xp)} XP</p>
        </div>
        <Meter value={maxed ? 1 : game.levelProgress} tone="grape" label={maxed ? "XP: maximum level reached" : `XP towards level ${game.level + 1}`} />
        <p className="caption">
          {maxed ? (
            "Maximum level. There is nothing left to grind."
          ) : (
            <>
              <N>{formatSteps(xpToNext)}</N> XP to Lv <N>{game.level + 1}</N>
            </>
          )}
        </p>
      </div>

      {/* Streak */}
      <div className="stack !gap-2 border-t-2 border-line pt-4">
        <div className="flex items-center gap-3">
          <Flame tier={game.flame.tier} size={44} />
          <div className="min-w-0 flex-1">
            <p className="label text-text-2">Streak</p>
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="num num-lg">{streak}</span>
              <span className="caption">
                {streak === 1 ? "day" : "days"} of <N>10,000</N>+ in a row
              </span>
            </p>
          </div>
          <div className="text-right">
            <p className="label text-text-2">Longest</p>
            <p className="num num-md">{player.longestStreak}</p>
          </div>
        </div>
        <Meter
          value={nextAt ? streak / nextAt : 1}
          tone="fire"
          label={nextTier ? `Streak: ${streak} of ${nextTier.at} days towards the ${nextTier.name} flame` : "Streak: top flame reached"}
        />
        <p className="caption">
          {game.flame.name && <span className="chip mr-2">{game.flame.name}</span>}
          {nextTier ? (
            streak === 0 ? (
              <>
                No streak yet. One <N>10,000</N> day lights it; <N>{nextTier.at}</N> in a row earns the first flame.
              </>
            ) : (
              <>
                <N>{nextTier.at - streak}</N> more {nextTier.at - streak === 1 ? "day" : "days"} to the {nextTier.name} flame
              </>
            )
          ) : (
            "Top flame. Every single day so far."
          )}
        </p>
        {toKeep !== null && (
          <p className="well px-3 py-2 text-[14px] font-extrabold leading-snug">
            <N>{formatSteps(toKeep)}</N> to keep it today. {isYou ? "The fridge does not count." : `${name} knows where the door is.`}
          </p>
        )}
      </div>

      {/* Week Cup */}
      <div className="stack !gap-2 border-t-2 border-line pt-4">
        <p className="label text-text-2">Week Cup medals</p>
        <ul className="grid grid-cols-3 gap-2">
          {(["gold", "silver", "bronze"] as const).map((medal) => (
            <li key={medal} className="well flex flex-col items-center gap-1 px-2 py-2.5 sm:flex-row sm:justify-center sm:gap-3">
              <IconCoin icon={MEDAL_ICON[medal]} tone="grape" size={28} />
              <span className="flex flex-col items-center leading-none sm:items-start">
                <span className="num num-md">{game.medals[medal]}</span>
                <span className="label mt-1 text-text-2">{MEDAL_LABEL[medal]}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="caption">
          <N>{decided}</N> of <N>{season.cups.length}</N> weeks decided.
          {openCup && (
            <>
              {" "}
              <Numerals text={`Week ${openCup.week} (${openCup.name}) closes ${formatDayLong(openCup.end)}.`} />
            </>
          )}
        </p>
      </div>
    </div>
  );
}
