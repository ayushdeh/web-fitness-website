import { BadgeSticker } from "@/components/kit/figures";
import { Reveal } from "@/components/kit/Reveal";
import { StickerAvatar } from "@/components/kit/StickerAvatar";

import type { BookPlayer, BookSticker } from "./model";
import { NO_RING } from "./ring";
import { StickerButton } from "./StickerSheet";

interface StickerTileProps {
  sticker: BookSticker;
  players: Record<string, BookPlayer>;
  /** Position inside its rarity group, for the arrival stagger. */
  index: number;
}

/**
 * One slot in the book: the sticker, its name, and who has it. The whole tile opens the sheet.
 * Rendered on the server (the sticker and avatar outlines are drawn there), then handed to the grid.
 */
export function StickerTile({ sticker, players, index }: StickerTileProps) {
  const held = sticker.holders.length;
  // A signed-in player sees their own book: earned only if THEY hold it. A spectator sees the group's.
  const earned = sticker.mine ? sticker.mine.earned : held > 0;
  const cursed = sticker.rarity === "cursed";
  const progress = sticker.mine && !earned && !cursed ? sticker.mine.progress : 0;

  return (
    <li className="relative flex flex-col items-center gap-1 rounded-[14px] px-1 py-2 text-center transition-transform hover:bg-well active:scale-[0.97]">
      <Reveal variant="pop" index={index} className="lg:my-2">
        <span className={`block lg:scale-[1.2] ${!earned && progress === 0 ? NO_RING : ""}`} aria-hidden="true">
          <BadgeSticker id={sticker.id} earned={earned} progress={progress} size={72} />
        </span>
      </Reveal>
      {/* The button's pseudo-element covers the tile, so the sticker above it is part of the tap target. */}
      <StickerButton id={sticker.id} className="flex w-full flex-col items-center gap-1 rounded-[10px] after:absolute after:inset-0 after:rounded-[14px]">
        <span className="flex min-h-8 items-center text-[13px] font-extrabold leading-4">{sticker.name}</span>
        {sticker.mine && <span className="sr-only">{earned ? "In your book." : cursed ? "Not in your book." : `Locked. ${Math.round(progress * 100)}% there.`}</span>}
        <span className="flex h-5 items-center justify-center" aria-hidden="true">
          {sticker.holders.slice(0, 4).map((holder, i) => {
            const player = players[holder.id];
            return player ? <StickerAvatar key={holder.id} participant={player} size={20} className={i ? "-ml-1.5" : ""} /> : null;
          })}
        </span>
        <span className="caption">
          {held > 0 ? (
            <>
              held by <span className="num text-[15px]">{held}</span>
            </>
          ) : (
            "nobody yet"
          )}
        </span>
      </StickerButton>
    </li>
  );
}
