import { BadgeSticker, RARITY_LABEL } from "@/components/kit/figures";
import { StickerAvatar } from "@/components/kit/StickerAvatar";
import { Empty } from "@/components/kit/ui";

import type { FlexItem } from "./model";
import { StickerButton } from "./StickerSheet";

interface RarestFlexProps {
  /** Stickers held by exactly one player, rarest first. */
  items: FlexItem[];
  /** Solo stickers left out of `items`. */
  more: number;
  viewerId: string | null;
}

/** Stickers only one player holds right now: the sticker, what it took, and whose it is. */
export function RarestFlex({ items, more, viewerId }: RarestFlexProps) {
  if (items.length === 0) {
    return <Empty>Nobody holds a sticker alone right now. First to something rare gets the flex.</Empty>;
  }
  return (
    <>
      <ul className="grid gap-[var(--card-gap)] sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <li key={item.id} className="flex">
            <StickerButton id={item.id} className="plate pad flex w-full items-center gap-3 text-left transition-transform active:translate-x-0.5 active:translate-y-0.5">
              <span aria-hidden="true">
                <BadgeSticker id={item.id} earned size={64} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="name block">{item.name}</span>
                <span className="caption line-clamp-2">
                  {RARITY_LABEL[item.rarity]} · {item.how}
                </span>
                <span className="mt-2 flex items-center gap-2">
                  <span aria-hidden="true">
                    <StickerAvatar participant={item.holder} size={26} />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[13px] font-extrabold">{item.holder.id === viewerId ? "Only you" : `Only ${item.holder.name}`}</span>
                  <span className="num num-sm whitespace-nowrap">
                    <span className="sr-only">since </span>
                    {item.when}
                  </span>
                </span>
              </span>
            </StickerButton>
          </li>
        ))}
      </ul>
      {more > 0 && (
        <p className="caption mt-3">
          And <span className="num text-[15px]">{more}</span> more solo {more === 1 ? "sticker" : "stickers"} in{" "}
          <a href="#book" className="link">
            the book below
          </a>
          .
        </p>
      )}
    </>
  );
}
