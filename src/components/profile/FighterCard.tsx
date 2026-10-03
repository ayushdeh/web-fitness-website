import { Watch } from "lucide-react";

import { freshnessOf, StickerAvatar, type Freshness } from "@/components/kit/StickerAvatar";
import { Button, MoveChip, RankPlate } from "@/components/kit/ui";
import { timeAgo } from "@/lib/format";
import { playerNumber } from "@/lib/identity";
import type { PlayerStats } from "@/lib/league";

import { Numerals, SourceTag } from "./bits";

interface FighterCardProps {
  player: PlayerStats;
  /** Players in the league, for "of N". */
  count: number;
  /** Playing style read off the data (for fun). */
  klass: { name: string; blurb: string };
  live: boolean;
  nowMs: number;
  /** The signed-in viewer is looking at their own profile. */
  isYou: boolean;
  /** Won yesterday's crown. */
  crowned: boolean;
}

const DOT: Record<Freshness, string> = { today: "bg-go", yesterday: "bg-fire", ghost: "bg-ko" };
const SYNC_NOTE: Record<Freshness, string> = {
  today: "Logged today.",
  yesterday: "Nothing logged yet today.",
  ghost: "Nothing logged for over a day.",
};

/**
 * The character-select card: sticker, name, rank, class and where their steps come from.
 * The sunburst panel carries no numbers; those sit on the plain card face below it.
 */
export function FighterCard({ player, count, klass, live, nowMs, isYou, crowned }: FighterCardProps) {
  const { participant } = player;
  const fresh = freshnessOf(player, live);
  const long = participant.name.length > 8;

  return (
    <article data-player={playerNumber(participant.colorIndex)} className="plate flex h-full flex-col overflow-hidden">
      <div className="tx-sunburst-strong flex items-center gap-4 border-b-[3px] border-edge bg-[var(--p-tint)] px-4 pb-5 pt-6 lg:gap-6 lg:px-6 lg:pb-7 lg:pt-8">
        <StickerAvatar participant={participant} size={72} crown={crowned} freshness={fresh} className="lg:!hidden" />
        <StickerAvatar participant={participant} size={128} crown={crowned} freshness={fresh} className="max-lg:!hidden" />
        <div className="min-w-0 flex-1">
          {isYou && <span className="chip face-frost mb-2">This is you</span>}
          <h1 className={`display break-words ${long ? "title" : "title-xl"}`}>{participant.name}</h1>
          {participant.tagline && <p className="mt-2 text-[14px] font-extrabold leading-snug lg:text-[15px]">{participant.tagline}</p>}
        </div>
      </div>

      <div className="pad stack flex-1 !gap-4">
        <div className="flex items-center gap-3">
          <RankPlate rank={player.rank} size="lg" money />
          <div className="min-w-0 leading-tight">
            <p className="num num-md">of {count}</p>
            <p className="caption">Rank by total steps</p>
          </div>
          <div className="ml-auto flex flex-col items-end gap-1">
            <MoveChip delta={player.rankDelta} />
            <span className="caption">since yesterday</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t-2 border-line pt-4">
          <span className="chip face-grape" title="Playing style, read off the data. For fun.">
            {klass.name}
          </span>
          <p className="caption min-w-[16ch] flex-1">{klass.blurb}</p>
        </div>

        <dl className="grid gap-3 border-t-2 border-line pt-4">
          <div className="flex items-start gap-3">
            <dt className="label w-[60px] shrink-0 pt-1 text-text-2">Device</dt>
            <dd className="flex min-w-0 flex-1 flex-wrap items-center gap-2 font-extrabold">
              <Watch size={16} strokeWidth={2.5} className="shrink-0" aria-hidden="true" />
              <span className="min-w-0 break-words">{participant.device || "Not declared"}</span>
              {player.sources.map((source) => (
                <SourceTag key={source} source={source} />
              ))}
            </dd>
          </div>
          <div className="flex items-start gap-3">
            <dt className="label w-[60px] shrink-0 pt-1.5 text-text-2">Sync</dt>
            <dd className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
              <span className="chip">
                <span className={`h-2.5 w-2.5 rounded-full border-2 border-ink ${DOT[fresh]}`} aria-hidden="true" />
                {player.lastSyncAt ? <Numerals text={`Synced ${timeAgo(player.lastSyncAt, nowMs)}`} className="!text-[15px]" /> : "No sync yet"}
              </span>
              {live && <span className="caption">{SYNC_NOTE[fresh]}</span>}
            </dd>
          </div>
        </dl>

        {isYou && (
          <div className="mt-auto pt-1">
            <Button href="/sync" block>
              Log steps
            </Button>
          </div>
        )}
      </div>
    </article>
  );
}
