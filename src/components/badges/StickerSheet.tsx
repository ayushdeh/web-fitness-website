"use client";

import { Star } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { createContext, useCallback, useContext, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";

import { Sheet } from "@/components/kit/controls";
import { BadgeSticker, RARITY_LABEL, RARITY_TONE } from "@/components/kit/figures";
import { spring } from "@/components/kit/motion";
import { StickerAvatar } from "@/components/kit/StickerAvatar";
import { ForFun, IconCoin } from "@/components/kit/ui";

import { Bar } from "./Bar";
import type { BookPlayer, BookSticker } from "./model";
import { NO_RING } from "./ring";

/*
 * The Sticker Book's one interactive island: it holds the book data, and the
 * sheet that opens when any sticker on the page is tapped. The sections around
 * it stay server-rendered and reach the sheet through <StickerButton>.
 */

interface BookContext {
  stickers: BookSticker[];
  players: Record<string, BookPlayer>;
  /** The signed-in player's id, or null for a spectator. */
  viewerId: string | null;
  open: (id: string) => void;
}

const Context = createContext<BookContext | null>(null);

export function useBook(): BookContext {
  const book = useContext(Context);
  if (!book) throw new Error("useBook must be used inside <StickerBook>");
  return book;
}

interface StickerBookProps {
  stickers: BookSticker[];
  players: Record<string, BookPlayer>;
  viewerId: string | null;
  children: ReactNode;
}

export function StickerBook({ stickers, players, viewerId, children }: StickerBookProps) {
  // The id outlives `open` so the sheet keeps its content while it slides away.
  const [sheet, setSheet] = useState<{ id: string | null; open: boolean }>({ id: null, open: false });
  const open = useCallback((id: string) => setSheet({ id, open: true }), []);
  const close = useCallback(() => setSheet((current) => ({ ...current, open: false })), []);
  const book = useMemo(() => ({ stickers, players, viewerId, open }), [stickers, players, viewerId, open]);
  const current = sheet.id ? stickers.find((s) => s.id === sheet.id) : undefined;

  return (
    <Context.Provider value={book}>
      {children}
      <Sheet open={sheet.open && current !== undefined} onClose={close} title={current?.name}>
        {current && <StickerDetail key={current.id} sticker={current} />}
      </Sheet>
    </Context.Provider>
  );
}

/** A real button that opens a sticker's sheet. Children are rendered on the server; keep them to inline elements. */
export function StickerButton({ id, className, children }: { id: string; className?: string; children: ReactNode }) {
  const { open } = useBook();
  return (
    <button type="button" aria-haspopup="dialog" className={className} onClick={() => open(id)}>
      {children}
    </button>
  );
}

/* ───────────────────────────── the sheet ───────────────────────────── */

/** Chill Mode is a data attribute on <html>; read it like any other external store. */
function subscribeToCalm(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-calm"] });
  return () => observer.disconnect();
}

/** True when the sticker should simply appear: the OS asks for reduced motion, or Chill Mode is on. */
function useStill(): boolean {
  const reduced = useReducedMotion();
  const chill = useSyncExternalStore(
    subscribeToCalm,
    () => document.documentElement.dataset.calm === "true",
    () => false,
  );
  return chill || reduced === true;
}

const STICKER = 140;

/** Sticker Slap: an earned sticker drops in from close to the camera and lands a little crooked. */
function Stage({ id, earned, progress }: { id: string; earned: boolean; progress: number }) {
  const still = useStill();

  if (!earned) {
    return (
      <div className={`flex h-[172px] items-center justify-center ${progress === 0 ? NO_RING : ""}`}>
        <BadgeSticker id={id} earned={false} progress={progress} size={STICKER} />
      </div>
    );
  }

  return (
    // The sticker starts wider than a phone; clip it sideways at the sheet's edge so the sheet never scrolls.
    <div className="relative -mx-5 flex h-[172px] items-center justify-center overflow-x-clip">
      {!still && (
        <motion.span
          className="pointer-events-none absolute rounded-full border-4 border-edge"
          style={{ width: STICKER, height: STICKER }}
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1.6, opacity: [0.6, 0] }}
          transition={{ duration: 0.4, ease: "easeOut", delay: 0.3 }}
          aria-hidden="true"
        />
      )}
      <motion.div
        className="pointer-events-none relative"
        style={still ? { rotate: -6 } : undefined}
        initial={still ? { opacity: 0 } : { opacity: 0, scale: 2.4, rotate: -20 }}
        animate={still ? { opacity: 1 } : { opacity: 1, scale: 1, rotate: -6 }}
        transition={still ? { duration: 0.2 } : { ...spring.bouncy, delay: 0.12, opacity: { duration: 0.12, delay: 0.12 } }}
      >
        <BadgeSticker id={id} earned size={STICKER} />
      </motion.div>
    </div>
  );
}

function StickerDetail({ sticker }: { sticker: BookSticker }) {
  const { players, viewerId } = useBook();
  const playerCount = Object.keys(players).length;
  const held = sticker.holders.length;
  const cursed = sticker.rarity === "cursed";
  // A signed-in player sees their own book; a spectator sees the group's.
  const earned = sticker.mine ? sticker.mine.earned : held > 0;
  const locked = sticker.mine !== null && !sticker.mine.earned;
  const pct = sticker.mine ? Math.round(sticker.mine.progress * 100) : 0;
  const sameDay = held > 1 && sticker.holders.every((h) => !h.first);

  return (
    <div className="flex flex-col gap-4">
      <Stage id={sticker.id} earned={earned} progress={locked && !cursed ? (sticker.mine?.progress ?? 0) : 0} />

      <div className="flex flex-wrap items-center justify-center gap-3">
        <span className={`chip face-${RARITY_TONE[sticker.rarity]}`}>{RARITY_LABEL[sticker.rarity]}</span>
        <ForFun />
      </div>

      <div className="text-center">
        <p className="text-[17px] font-extrabold leading-snug">{sticker.how}</p>
        {cursed && <p className="caption mt-1">A joke sticker. It costs nothing and proves you are human.</p>}
      </div>

      {locked &&
        (cursed ? (
          <p className="well px-3 py-3 text-center font-extrabold">Not in your book. Keep it that way.</p>
        ) : (
          <div className="well flex flex-col gap-2 p-3">
            <div className="flex items-baseline justify-between gap-3">
              <span className="label">Your progress</span>
              <span className="num num-md">{pct}%</span>
            </div>
            <Bar value={pct} max={100} label="Your progress towards this sticker" tone="arcade" className="!bg-card" />
            <p className="caption">{sticker.mine?.hint}</p>
          </div>
        ))}

      <div>
        <h3 className="label mb-2">
          Held by <span className="num text-[15px]">{held}</span> of <span className="num text-[15px]">{playerCount}</span>
        </h3>
        {held > 0 ? (
          <ul className="flex flex-col gap-1">
            {sticker.holders.map((holder) => {
              const player = players[holder.id];
              if (!player) return null;
              const you = holder.id === viewerId;
              return (
                <li key={holder.id}>
                  <Link
                    href={`/p/${holder.id}`}
                    className={`flex min-h-11 items-center gap-3 rounded-[10px] border-2 px-2 py-1 ${you ? "face-frost border-edge" : "border-transparent hover:bg-well"}`}
                  >
                    <span aria-hidden="true">
                      <StickerAvatar participant={player} size={36} />
                    </span>
                    <span className="name min-w-0 flex-1 truncate">{player.name}</span>
                    {you && <span className="chip face-snow">You</span>}
                    {holder.first && (
                      <span className="inline-flex" title="First to earn it">
                        <IconCoin icon={Star} tone="grape" size={24} />
                        <span className="sr-only">First to earn it.</span>
                      </span>
                    )}
                    <span className="num num-sm whitespace-nowrap">{holder.when}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="well px-3 py-4 text-center font-extrabold">{cursed ? "Nobody has this one. Suspiciously well behaved." : "Nobody has this yet. First one in gets the star."}</p>
        )}
        {sameDay && <p className="caption mt-2">All on the same day, so nobody gets the star.</p>}
      </div>
    </div>
  );
}
