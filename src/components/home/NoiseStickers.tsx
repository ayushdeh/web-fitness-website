import Link from "next/link";

import { BadgeSticker } from "@/components/kit/figures";
import { StickerAvatar } from "@/components/kit/StickerAvatar";
import { ForFun } from "@/components/kit/ui";
import { formatDay } from "@/lib/dates";
import { badgeDef, RARITY_ORDER, type Season } from "@/lib/game";

/** How many unlocks the rail shows. */
const SHOWN = 4;

/**
 * The desktop rail beside the feed preview: the most recent sticker unlocks.
 * Phones skip it; the Badges tab is one tap away there.
 */
export function NoiseStickers({ season, className }: { season: Season; className?: string }) {
  const fresh = season.league.players
    .flatMap((player) => (season.game[player.participant.id]?.badges ?? []).map((badge) => ({ player, def: badgeDef(badge.id), day: badge.day })))
    // Cursed stickers are not a flex. The feed still reports them.
    .filter((unlock) => unlock.def.rarity !== "cursed")
    .sort((a, b) => b.day.localeCompare(a.day) || RARITY_ORDER.indexOf(b.def.rarity) - RARITY_ORDER.indexOf(a.def.rarity) || a.player.rank - b.player.rank)
    .slice(0, SHOWN);

  return (
    <aside className={`plate pad stack ${className ?? ""}`}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="label pt-1 text-text-2">Fresh stickers</h3>
        <ForFun />
      </div>
      {fresh.length ? (
        <ul className="flex flex-col gap-3">
          {fresh.map(({ player, def, day }) => (
            <li key={`${def.id}:${player.participant.id}`} className="flex items-center gap-3">
              <BadgeSticker id={def.id} earned size={48} />
              <div className="min-w-0 flex-1">
                <p className="name truncate">{def.name}</p>
                <p className="caption flex items-center gap-1.5">
                  <StickerAvatar participant={player.participant} size={20} />
                  <span className="truncate">
                    {player.participant.name}, {formatDay(day)}
                  </span>
                </p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="well px-3 py-4 text-center font-extrabold">No stickers yet. Ten thousand steps fixes that.</p>
      )}
      <Link href="/badges" className="link inline-flex min-h-11 items-center self-start">
        Open the sticker book
      </Link>
    </aside>
  );
}
