import Link from "next/link";

import { BadgeSticker, RARITY_LABEL } from "@/components/kit/figures";
import { Reveal } from "@/components/kit/Reveal";
import { Button, Empty } from "@/components/kit/ui";
import { formatDay } from "@/lib/dates";
import { BADGES, badgeDef, RARITY_ORDER, type PlayerGame } from "@/lib/game";

import { N, Numerals } from "./bits";

interface BadgeShelfProps {
  game: PlayerGame;
  name: string;
  isYou: boolean;
}

/** Earned stickers shown on the shelf; the rest live in the sticker book. */
const SHELF = 8;

/**
 * Earned stickers, newest first, then the three locked ones this player is closest to.
 * All of it is for fun; the section that holds the shelf wears the stub.
 */
export function BadgeShelf({ game, name, isYou }: BadgeShelfProps) {
  const earned = game.badges;
  const upNext = BADGES.map((def, order) => ({ def, order, state: game.badgeState[def.id] }))
    // Cursed stickers are nobody's goal, so they never show as "up next".
    .filter((b) => b.state && !b.state.earnedOn && b.def.rarity !== "cursed")
    .sort((a, b) => b.state.progress - a.state.progress || RARITY_ORDER.indexOf(a.def.rarity) - RARITY_ORDER.indexOf(b.def.rarity) || a.order - b.order)
    .slice(0, 3);

  return (
    <div className="plate pad stack !gap-5">
      <div className="stack !gap-3">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="name">Earned</h3>
          <p className="caption">
            <N>{earned.length}</N> of <N>{BADGES.length}</N>
          </p>
        </div>
        {earned.length ? (
          <ul className="grid grid-cols-3 gap-x-2 gap-y-4 min-[360px]:grid-cols-4">
            {earned.slice(0, SHELF).map((badge, i) => {
              const def = badgeDef(badge.id);
              return (
                <li key={badge.id}>
                  <Reveal index={i} variant="pop" className="flex flex-col items-center gap-1.5 text-center">
                    <BadgeSticker id={badge.id} earned size={60} />
                    <span className="text-[13px] font-black leading-tight">{def.name}</span>
                    <span className="caption !leading-none">
                      <Numerals text={formatDay(badge.day)} />
                    </span>
                  </Reveal>
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty>{isYou ? "No stickers yet. Ten thousand steps fixes that." : `No stickers for ${name} yet. Ten thousand steps fixes that.`}</Empty>
        )}
        {earned.length > SHELF && (
          <p className="caption">
            Plus <N>{earned.length - SHELF}</N> older {earned.length - SHELF === 1 ? "sticker" : "stickers"} in{" "}
            <Link href="/badges" className="link">
              the sticker book
            </Link>
            .
          </p>
        )}
      </div>

      {upNext.length > 0 && (
        <div className="stack !gap-3 border-t-2 border-line pt-4">
          <h3 className="name">Up next</h3>
          <ul className="stack !gap-3">
            {upNext.map(({ def, state }) => (
              <li key={def.id} className="flex items-center gap-3">
                <BadgeSticker id={def.id} earned={false} progress={state.progress} size={52} />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-baseline gap-x-2 text-[15px] font-black leading-tight">
                    {def.name}
                    <span className="label text-text-2">{RARITY_LABEL[def.rarity]}</span>
                  </p>
                  <p className="caption">
                    <Numerals text={def.how} />
                  </p>
                  <p className="caption !text-text">
                    <Numerals text={state.hint} />
                  </p>
                </div>
                <span className="num num-md shrink-0 text-right">
                  {Math.round(state.progress * 100)}%<span className="sr-only"> of the way there</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Button href="/badges" tone="grape" block>
        Open the sticker book
      </Button>
    </div>
  );
}
