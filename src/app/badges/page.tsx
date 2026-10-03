import type { Metadata } from "next";

import { BookHeader } from "@/components/badges/BookHeader";
import { buildBook } from "@/components/badges/model";
import { RarestFlex } from "@/components/badges/RarestFlex";
import { StickerGrid, type GridGroup, type GridTile } from "@/components/badges/StickerGrid";
import { StickerBook } from "@/components/badges/StickerSheet";
import { StickerTable } from "@/components/badges/StickerTable";
import { StickerTile } from "@/components/badges/StickerTile";
import { UpNext } from "@/components/badges/UpNext";
import { RARITY_LABEL } from "@/components/kit/figures";
import { ForFun, SectionTitle } from "@/components/kit/ui";
import { getSeason, getViewerId } from "@/lib/data";
import { RARITY_ORDER, type Rarity } from "@/lib/game";

export const metadata: Metadata = {
  title: "Badges",
  description: "The sticker book: every badge, who holds it and how to earn it. For fun only; none of them touch the pot.",
};

/** One line per rarity group. Cursed stickers are jokes, not shaming. */
const BLURB: Record<Rarity, string> = {
  common: "The warm-up lap.",
  rare: "Takes a proper effort.",
  epic: "People will ask how.",
  legendary: "A whole season of showing up.",
  cursed: "Joke stickers. Everyone has a rajai day.",
};

/** STICKER BOOK: every badge in the game. The whole page is the for-fun layer; total steps alone decide the pot. */
export default async function BadgesPage() {
  const [season, viewerId] = await Promise.all([getSeason(), getViewerId()]);
  const book = buildBook(season, viewerId);
  const me = book.viewer?.id ?? null;
  const total = book.stickers.length;
  const myRow = book.table.find((row) => row.player.id === me);
  const mix = RARITY_ORDER.map((rarity) => ({ label: RARITY_LABEL[rarity], count: myRow?.counts[rarity] ?? 0 })).filter((item) => item.count > 0);

  const groups: GridGroup[] = RARITY_ORDER.map((rarity) => ({ rarity, label: RARITY_LABEL[rarity], blurb: BLURB[rarity] }));
  const tiles: GridTile[] = RARITY_ORDER.flatMap((rarity) =>
    book.stickers
      .filter((sticker) => sticker.rarity === rarity)
      .map((sticker, index) => ({
        id: sticker.id,
        rarity,
        mine: sticker.mine?.earned === true,
        node: <StickerTile sticker={sticker} players={book.players} index={index} />,
      })),
  );

  return (
    <StickerBook stickers={book.stickers} players={book.players} viewerId={me}>
      <section className="section">
        <div className="wrap">
          <h1 className="sr-only">Badges</h1>
          <SectionTitle title="Sticker book" sub={`${total} stickers. None of them touch the pot.`} tone="grape" action={<ForFun />} />
          <div className="grid gap-[var(--card-gap)] lg:grid-cols-12">
            <div className="lg:col-span-5">
              <BookHeader viewer={book.viewer} mineCount={book.mineCount} mix={mix} groupUnlocked={book.groupUnlocked} total={total} />
            </div>
            <div className="lg:col-span-7">
              <UpNext items={book.upNext} signedIn={me !== null} />
            </div>
          </div>
        </div>
      </section>

      <section className="section section-band">
        <div className="wrap">
          <SectionTitle title="Rarest flex" sub="Stickers only one player holds. For now." tone="pow" action={<ForFun />} />
          <RarestFlex items={book.flex} more={book.flexMore} viewerId={me} />
        </div>
      </section>

      <section id="book" className="section">
        <div className="wrap">
          <SectionTitle title="The whole book" sub="Tap a sticker to see how it is earned and who has it." tone="arcade" action={<ForFun />} />
          <StickerGrid groups={groups} tiles={tiles} signedIn={me !== null} />
        </div>
      </section>

      <section className="section section-band defer">
        <div className="wrap">
          <SectionTitle title="Who has what" sub="Sticker counts by rarity, with level and title. Sorted by stickers, never by steps." tone="grape" action={<ForFun />} />
          <StickerTable rows={book.table} viewerId={me} />
        </div>
      </section>
    </StickerBook>
  );
}
