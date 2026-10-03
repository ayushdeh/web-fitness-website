import Link from "next/link";

import { StickerAvatar } from "@/components/kit/StickerAvatar";

import { Bar } from "./Bar";
import type { BookPlayer } from "./model";

interface BookHeaderProps {
  /** The signed-in player, or null for a spectator. */
  viewer: BookPlayer | null;
  /** Stickers the viewer holds. */
  mineCount: number;
  /** The viewer's stickers by rarity, non-zero only, e.g. Common 3, Rare 1. */
  mix: { label: string; count: number }[];
  /** Stickers held by at least one player. */
  groupUnlocked: number;
  /** Stickers in the book. */
  total: number;
}

const MONEY_LINE = "Badges are for bragging. Steps are for the bank.";

/** The count card: "You: 9 of 33" on a frost face for a player, the group's count for a spectator. */
export function BookHeader({ viewer, mineCount, mix, groupUnlocked, total }: BookHeaderProps) {
  if (viewer) {
    return (
      <div className="plate pad face-frost flex h-full flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <p className="flex items-baseline gap-2">
            <span className="label">You</span>
            <span className="num num-xl">{mineCount}</span>
            <span className="text-[15px] font-extrabold">of</span>
            <span className="num num-lg">{total}</span>
            <span className="sr-only">stickers</span>
          </p>
          <StickerAvatar participant={viewer} size={48} />
        </div>
        <Bar value={mineCount} max={total} label="Stickers in your book" onBright />
        {mix.length > 0 ? (
          <p className="caption flex flex-wrap gap-x-3">
            {mix.map((item) => (
              <span key={item.label}>
                {item.label} <span className="num text-[15px]">{item.count}</span>
              </span>
            ))}
          </p>
        ) : (
          <p className="caption">No stickers yet. Ten thousand steps fixes that.</p>
        )}
        <p className="mt-auto font-extrabold">{MONEY_LINE}</p>
      </div>
    );
  }

  return (
    <div className="plate pad flex h-full flex-col gap-3">
      <div>
        <p className="flex items-baseline gap-2">
          <span className="label">The group</span>
          <span className="num num-xl">{groupUnlocked}</span>
          <span className="text-[15px] font-extrabold">of</span>
          <span className="num num-lg">{total}</span>
          <span className="sr-only">stickers</span>
        </p>
        <p className="caption mt-1">unlocked by at least one player</p>
      </div>
      <Bar value={groupUnlocked} max={total} label="Stickers unlocked by the group" />
      <p className="font-extrabold">{MONEY_LINE}</p>
      <p className="caption mt-auto">
        Playing?{" "}
        <Link href="/sync" className="link">
          Sign in with your personal link
        </Link>{" "}
        to see your own book.
      </p>
    </div>
  );
}
