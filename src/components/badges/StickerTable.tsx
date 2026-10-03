import Link from "next/link";

import { RARITY_LABEL } from "@/components/kit/figures";
import { StickerAvatar } from "@/components/kit/StickerAvatar";
import { Empty } from "@/components/kit/ui";
import { RARITY_ORDER } from "@/lib/game";

import type { TableRow } from "./model";

interface StickerTableProps {
  /** Most stickers first. */
  rows: TableRow[];
  viewerId: string | null;
}

/** One column per rarity from 1024px up; below that the counts sit inline under the player's name. */
const COLUMNS = "lg:grid-cols-[minmax(0,1fr)_repeat(5,88px)_72px]";

/**
 * Every player's sticker count by rarity, with their level and title. Sorted by stickers,
 * never by steps, and it carries no rank numbers: this table decides nothing.
 */
export function StickerTable({ rows, viewerId }: StickerTableProps) {
  if (rows.length === 0) {
    return <Empty>No players yet. The book is waiting.</Empty>;
  }
  return (
    <div className="plate overflow-hidden">
      <div className={`hidden gap-x-2 border-b-2 border-line px-[var(--card-pad)] py-2 lg:grid ${COLUMNS}`} aria-hidden="true">
        <span className="label text-text-2">Player</span>
        {RARITY_ORDER.map((rarity) => (
          <span key={rarity} className="label text-right text-text-2">
            {RARITY_LABEL[rarity]}
          </span>
        ))}
        <span className="label text-right text-text-2">Total</span>
      </div>
      <ol>
        {rows.map((row) => {
          const you = row.player.id === viewerId;
          return (
            <li key={row.player.id} className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 border-b-2 border-line px-[var(--card-pad)] py-2 last:border-b-0 ${COLUMNS} ${you ? "face-frost" : ""}`}>
              <Link href={`/p/${row.player.id}`} className="flex min-h-11 min-w-0 items-center gap-3">
                <span aria-hidden="true">
                  <StickerAvatar participant={row.player} size={36} />
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-2">
                    <span className="name truncate">{row.player.name}</span>
                    {you && <span className="chip face-snow">You</span>}
                  </span>
                  <span className="caption block truncate">
                    Level <span className="num text-[15px]">{row.level}</span> · {row.title}
                  </span>
                </span>
              </Link>

              {/* Phones: a wrapping line of the non-zero counts. Desktop: the wrapper dissolves and each count takes its column. */}
              <div className="col-span-2 row-start-2 flex flex-wrap gap-x-3 pl-12 lg:contents">
                {RARITY_ORDER.map((rarity) => {
                  const count = row.counts[rarity];
                  return (
                    <span key={rarity} className={`lg:text-right ${count === 0 ? "max-lg:hidden lg:opacity-50" : ""}`}>
                      <span className="caption lg:sr-only">{RARITY_LABEL[rarity]} </span>
                      <span className="num num-sm">{count}</span>
                    </span>
                  );
                })}
                {row.total === 0 && <span className="caption lg:hidden">No stickers yet</span>}
              </div>

              <span className="col-start-2 row-start-1 text-right lg:col-start-auto lg:row-start-auto">
                <span className="num num-lg">{row.total}</span>
                <span className="sr-only"> {row.total === 1 ? "sticker" : "stickers"} in total</span>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
