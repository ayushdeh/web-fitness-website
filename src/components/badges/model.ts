import { formatDay, formatDayLong } from "@/lib/dates";
import { BADGES, badgeDef, type Rarity, type Season } from "@/lib/game";

/*
 * View models for the Sticker Book. Built once on the server from the season;
 * everything here is plain data, safe to hand to the client components.
 * Nothing on this page touches the pot: stickers are the for-fun layer.
 */

export interface BookPlayer {
  id: string;
  name: string;
  colorIndex: number;
}

export interface BookHolder {
  id: string;
  /** The day it was earned, e.g. "Fri 2 Oct". */
  when: string;
  /** Got there before anyone else. Ties share it; when every holder tied, nobody gets it. */
  first: boolean;
}

export interface BookSticker {
  id: string;
  name: string;
  rarity: Rarity;
  /** The criteria in one plain sentence. */
  how: string;
  /** Earliest first. */
  holders: BookHolder[];
  /** The signed-in viewer's own state. Null for a spectator. */
  mine: { earned: boolean; progress: number; hint: string } | null;
}

export interface UpNextItem {
  id: string;
  name: string;
  /** 0–1 towards unlocking. */
  progress: number;
  /** The status line under the name. */
  line: string;
  /** Spectator view only: whoever is closest to it. */
  who: BookPlayer | null;
}

export interface FlexItem {
  id: string;
  name: string;
  rarity: Rarity;
  how: string;
  holder: BookPlayer;
  /** "2 Oct" */
  when: string;
}

export interface TableRow {
  player: BookPlayer;
  level: number;
  title: string;
  counts: Record<Rarity, number>;
  total: number;
}

export interface Book {
  /** All stickers, in book order (rarity, then the order they are defined in). */
  stickers: BookSticker[];
  players: Record<string, BookPlayer>;
  /** The signed-in player, or null for a spectator. */
  viewer: BookPlayer | null;
  /** Stickers the viewer holds. */
  mineCount: number;
  /** Stickers held by at least one player. */
  groupUnlocked: number;
  upNext: UpNextItem[];
  /** Stickers held by exactly one player, rarest first. */
  flex: FlexItem[];
  /** Solo stickers that did not fit in `flex`. */
  flexMore: number;
  /** Most stickers first. */
  table: TableRow[];
}

const FLEX_LIMIT = 6;
/** Rarest first. Cursed stickers are jokes, not a flex, so they never appear in "Rarest flex". */
const FLEX_ORDER: Record<Rarity, number> = { legendary: 0, epic: 1, rare: 2, common: 3, cursed: 4 };

export function buildBook(season: Season, viewerId: string | null): Book {
  const ranked = season.league.players;
  const players: Record<string, BookPlayer> = {};
  for (const p of ranked) players[p.participant.id] = { id: p.participant.id, name: p.participant.name, colorIndex: p.participant.colorIndex };

  const me = viewerId ? season.game[viewerId] : undefined;
  const viewer = me && viewerId ? (players[viewerId] ?? null) : null;
  const ownersOf = (id: string) => (season.badgeOwners[id] ?? []).filter((o) => players[o.participantId]);

  const stickers: BookSticker[] = BADGES.map((badge) => {
    const owners = ownersOf(badge.id);
    const earliest = owners[0]?.day;
    const tied = owners.filter((o) => o.day === earliest).length;
    // A star only means something when it separates people.
    const starred = owners.length === 1 || tied < owners.length;
    const state = me?.badgeState[badge.id];
    return {
      id: badge.id,
      name: badge.name,
      rarity: badge.rarity,
      how: badge.how,
      holders: owners.map((o) => ({ id: o.participantId, when: formatDayLong(o.day), first: starred && o.day === earliest })),
      mine: viewer ? { earned: Boolean(state?.earnedOn), progress: state?.progress ?? 0, hint: state?.hint ?? badge.how } : null,
    };
  });

  // Nobody is told to chase a cursed sticker.
  const chase = BADGES.map((badge, order) => ({ badge, order })).filter(({ badge }) => badge.rarity !== "cursed");
  let upNext: UpNextItem[];
  if (viewer && me) {
    upNext = chase
      .filter(({ badge }) => !me.badgeState[badge.id]?.earnedOn)
      .map(({ badge, order }) => {
        const state = me.badgeState[badge.id];
        return { order, item: { id: badge.id, name: badge.name, progress: state?.progress ?? 0, line: state?.hint ?? badge.how, who: null } };
      })
      .sort((a, b) => b.item.progress - a.item.progress || a.order - b.order)
      .slice(0, 3)
      .map(({ item }) => item);
  } else {
    // For a spectator: the stickers nobody has yet, and whoever is nearest to each.
    upNext = chase
      .filter(({ badge }) => ownersOf(badge.id).length === 0)
      .map(({ badge, order }) => {
        let progress = 0;
        let who: BookPlayer | null = null;
        let line = badge.how;
        for (const p of ranked) {
          const state = season.game[p.participant.id]?.badgeState[badge.id];
          if (state && state.progress > progress) {
            progress = state.progress;
            who = players[p.participant.id];
            line = state.hint;
          }
        }
        return { order, item: { id: badge.id, name: badge.name, progress, line, who } };
      })
      .sort((a, b) => b.item.progress - a.item.progress || a.order - b.order)
      .slice(0, 3)
      .map(({ item }) => item);
  }

  const solo = BADGES.filter((badge) => badge.rarity !== "cursed")
    .map((badge) => ({ badge, owners: ownersOf(badge.id) }))
    .filter(({ owners }) => owners.length === 1)
    .sort((a, b) => FLEX_ORDER[a.badge.rarity] - FLEX_ORDER[b.badge.rarity] || a.owners[0].day.localeCompare(b.owners[0].day));
  const flex: FlexItem[] = solo.slice(0, FLEX_LIMIT).map(({ badge, owners }) => ({
    id: badge.id,
    name: badge.name,
    rarity: badge.rarity,
    how: badge.how,
    holder: players[owners[0].participantId],
    when: formatDay(owners[0].day),
  }));

  const table: TableRow[] = ranked
    .map((p) => {
      const game = season.game[p.participant.id];
      const counts: Record<Rarity, number> = { common: 0, rare: 0, epic: 0, legendary: 0, cursed: 0 };
      for (const badge of game?.badges ?? []) counts[badgeDef(badge.id).rarity]++;
      return { player: players[p.participant.id], level: game?.level ?? 1, title: game?.title ?? "", counts, total: game?.badges.length ?? 0 };
    })
    .sort(
      (a, b) =>
        b.total - a.total ||
        b.counts.legendary - a.counts.legendary ||
        b.counts.epic - a.counts.epic ||
        b.counts.rare - a.counts.rare ||
        a.player.name.localeCompare(b.player.name),
    );

  return {
    stickers,
    players,
    viewer,
    mineCount: stickers.filter((s) => s.mine?.earned).length,
    groupUnlocked: stickers.filter((s) => s.holders.length > 0).length,
    upNext,
    flex,
    flexMore: Math.max(0, solo.length - FLEX_LIMIT),
    table,
  };
}
