import type { ReactNode } from "react";

import { StickerAvatar } from "@/components/kit/StickerAvatar";
import type { PlayerStats } from "@/lib/league";

/*
 * Turns one of the announcer's plain sentences into rich text:
 *  - every player's name gets their 20px sticker in front of it,
 *  - every number is set in the numeral face.
 * The sentences come ready-made from lib/game.ts, so this works on the text itself.
 */

/** "15,877", "#3", "x7", "2.5", "49%", "27h", "10,000+", "₹5,000". */
const NUMBER = String.raw`[#₹]?(?:x(?=\d))?\d+(?:,\d+)*(?:\.\d+)?(?:%|\+|[kLh](?!\p{L}))?`;

interface Lexicon {
  pattern: RegExp;
  byName: Map<string, PlayerStats[]>;
}

/** One pattern per league (the players array is the same object for a whole request). */
const lexicons = new WeakMap<readonly PlayerStats[], Lexicon>();

function escapePattern(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
}

function lexiconFor(players: readonly PlayerStats[]): Lexicon {
  const cached = lexicons.get(players);
  if (cached) return cached;
  const byName = new Map<string, PlayerStats[]>();
  for (const player of players) {
    const name = player.participant.name;
    if (!name.trim()) continue;
    byName.set(name, [...(byName.get(name) ?? []), player]);
  }
  // Longest first, so "Rhea K" wins over "Rhea". Names only match as whole words.
  const names = [...byName.keys()].sort((a, b) => b.length - a.length).map(escapePattern);
  const people = names.length ? String.raw`(?<![\p{L}\p{N}])(?<who>${names.join("|")})(?![\p{L}\p{N}])|` : "";
  const lexicon = { pattern: new RegExp(`${people}(?<num>${NUMBER})`, "gu"), byName };
  lexicons.set(players, lexicon);
  return lexicon;
}

/** A number inside running text: the numeral face, sized up a touch so it matches the words around it. */
export function N({ children }: { children: ReactNode }) {
  return <span className="num text-[1.15em]">{children}</span>;
}

interface RichOptions {
  /** Ids to favour when two players share a name (the event's own participants). */
  prefer?: (string | null)[];
  /** Players whose sticker is already on show; they get their name in bold but no second sticker. */
  shown?: ReadonlySet<string>;
  /** Sticker size in px. */
  avatar?: number;
}

export interface RichText {
  nodes: ReactNode[];
  /** Everyone the sentence names. */
  ids: Set<string>;
}

export function rich(text: string, players: readonly PlayerStats[], { prefer = [], shown, avatar = 20 }: RichOptions = {}): RichText {
  const { pattern, byName } = lexiconFor(players);
  const nodes: ReactNode[] = [];
  const ids = new Set<string>();
  let cursor = 0;

  for (const match of text.matchAll(pattern)) {
    const at = match.index ?? 0;
    if (at > cursor) nodes.push(text.slice(cursor, at));
    cursor = at + match[0].length;

    const who = match.groups?.who;
    if (who === undefined) {
      nodes.push(<N key={at}>{match[0]}</N>);
      continue;
    }
    const namesakes = byName.get(who) ?? [];
    const player = namesakes.find((p) => prefer.includes(p.participant.id)) ?? namesakes[0];
    if (!player) {
      nodes.push(who);
      continue;
    }
    const id = player.participant.id;
    const sticker = !ids.has(id) && !shown?.has(id);
    ids.add(id);
    nodes.push(
      <span key={at} className="whitespace-nowrap">
        {sticker && (
          // The name follows in text, so the sticker is decoration here.
          <span className="mr-[3px]" aria-hidden="true">
            <StickerAvatar participant={player.participant} size={avatar} />
          </span>
        )}
        <span className="font-black">{who}</span>
      </span>,
    );
  }
  if (cursor < text.length) nodes.push(text.slice(cursor));
  return { nodes, ids };
}

/** A sentence with its numbers in the numeral face and nothing else changed. */
export function Nums({ text }: { text: string }) {
  return <>{rich(text, []).nodes}</>;
}
