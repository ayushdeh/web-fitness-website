"use client";

import { Fragment, useState, type ReactNode } from "react";

import { Empty } from "@/components/kit/ui";
import type { Rarity } from "@/lib/game";

type Filter = "all" | "mine" | Rarity;

export interface GridTile {
  id: string;
  rarity: Rarity;
  /** The signed-in viewer holds it. */
  mine: boolean;
  /** The server-rendered <StickerTile/>. */
  node: ReactNode;
}

export interface GridGroup {
  rarity: Rarity;
  label: string;
  /** One line under the heading. */
  blurb: string;
}

interface StickerGridProps {
  /** Rarity groups, in book order. */
  groups: GridGroup[];
  /** Every tile, in book order. */
  tiles: GridTile[];
  /** Adds the "Mine" filter. */
  signedIn: boolean;
}

function matches(tile: GridTile, filter: Filter): boolean {
  if (filter === "all") return true;
  if (filter === "mine") return tile.mine;
  return tile.rarity === filter;
}

/** The whole book: filter chips, then every sticker grouped by rarity. The tiles themselves arrive rendered from the server. */
export function StickerGrid({ groups, tiles, signedIn }: StickerGridProps) {
  const [filter, setFilter] = useState<Filter>("all");

  const options: { id: Filter; label: string }[] = [
    { id: "all", label: "All" },
    ...(signedIn ? [{ id: "mine" as const, label: "Mine" }] : []),
    ...groups.map((group) => ({ id: group.rarity, label: group.label })),
  ];
  const visible = groups.map((group) => ({ ...group, items: tiles.filter((tile) => tile.rarity === group.rarity && matches(tile, filter)) })).filter((group) => group.items.length > 0);
  const shown = visible.reduce((sum, group) => sum + group.items.length, 0);

  return (
    <div className="stack">
      <div role="group" aria-label="Filter stickers" className="flex flex-wrap gap-2">
        {options.map((option) => {
          const selected = option.id === filter;
          return (
            <button
              key={option.id}
              type="button"
              // The pseudo-element stretches the tap target to 44px without making the chip itself bigger.
              className="chip relative !min-h-9 !px-3 after:absolute after:-inset-1"
              data-selected={selected}
              aria-pressed={selected}
              onClick={() => setFilter(option.id)}
            >
              {option.label}
              <span className="num text-[15px] opacity-80">{tiles.filter((tile) => matches(tile, option.id)).length}</span>
            </button>
          );
        })}
      </div>
      <p className="sr-only" aria-live="polite">
        Showing {shown} {shown === 1 ? "sticker" : "stickers"}.
      </p>

      {visible.length === 0 && <Empty>No stickers yet. Ten thousand steps fixes that.</Empty>}

      {visible.map(({ rarity, label, blurb, items }) => (
        <section key={rarity} aria-label={`${label} stickers`} className="plate pad">
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h3 className="flex items-baseline gap-2">
              <span className="name">{label}</span>
              <span className="num num-sm">{items.length}</span>
            </h3>
            <p className="caption">{blurb}</p>
          </div>
          <ul className="grid grid-cols-3 gap-1 lg:grid-cols-6 lg:gap-3">
            {items.map((tile) => (
              <Fragment key={tile.id}>{tile.node}</Fragment>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
