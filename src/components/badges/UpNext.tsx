import { BadgeSticker } from "@/components/kit/figures";
import { numerals } from "@/components/kit/numerals";
import { Empty } from "@/components/kit/ui";

import type { UpNextItem } from "./model";
import { NO_RING } from "./ring";
import { StickerButton } from "./StickerSheet";

interface UpNextProps {
  /** At most three locked stickers, closest first. */
  items: UpNextItem[];
  /** A player sees their own nearest stickers; a spectator sees the ones nobody has yet. */
  signedIn: boolean;
}

/** The three locked stickers nearest to unlocking, each with its progress ring. */
export function UpNext({ items, signedIn }: UpNextProps) {
  return (
    <div className="plate pad flex h-full flex-col gap-2">
      <div>
        <h3 className="name">{signedIn ? "Up next for you" : "Closest to unlocking"}</h3>
        <p className="caption">{signedIn ? "The locked stickers you are closest to." : "Nobody has these yet. Somebody is close."}</p>
      </div>
      {items.length > 0 ? (
        <ul className="flex flex-1 flex-col gap-1 lg:grid lg:grid-cols-3 lg:gap-3">
          {items.map((item) => {
            const pct = Math.round(item.progress * 100);
            return (
              <li key={item.id} className="flex">
                <StickerButton id={item.id} className="flex min-h-16 w-full items-center gap-3 rounded-[14px] p-1.5 text-left hover:bg-well lg:flex-col lg:justify-start lg:gap-2 lg:p-3 lg:text-center">
                  <span className={item.progress === 0 ? NO_RING : undefined} aria-hidden="true">
                    <BadgeSticker id={item.id} earned={false} progress={item.progress} size={56} />
                  </span>
                  <span className="min-w-0 flex-1 lg:flex-none">
                    <span className="name block">{item.name}</span>
                    <span className="caption block">{numerals(item.who ? `${item.who.name}: ${item.line}` : item.line)}</span>
                  </span>
                  <span className="num num-md shrink-0 text-right lg:mt-auto lg:text-center">
                    {pct}%<span className="sr-only"> there</span>
                  </span>
                </StickerButton>
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty>{signedIn ? "Nothing left to chase. The book is full." : "Every sticker has an owner. Show-offs."}</Empty>
      )}
    </div>
  );
}
