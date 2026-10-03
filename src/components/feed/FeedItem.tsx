import Link from "next/link";
import type { ReactNode } from "react";

import { BossBlob } from "@/components/kit/figures";
import { StickerAvatar } from "@/components/kit/StickerAvatar";
import { ForFun, IconCoin } from "@/components/kit/ui";
import { timeAgo } from "@/lib/format";
import type { FeedEvent, Season } from "@/lib/game";
import type { PlayerStats } from "@/lib/league";

import { rich } from "./rich";

interface FeedItemProps {
  event: FeedEvent;
  season: Season;
  /** A tighter variant for the Home preview: one bare row, no card of its own. */
  compact?: boolean;
  /** Optional. The signed-in player's id; events that name them get a frost "You" chip. */
  viewerId?: string | null;
}

/** Rivalry events are pow, the for-fun weekly events are grape. Everything else stays on a plain card. */
const ACCENT: Partial<Record<FeedEvent["kind"], "pow" | "grape">> = { overtake: "pow", leader: "pow", boss: "grape", cup: "grape" };

/** A wash of the accent over the card face, so the text keeps the theme's own colours. */
const TINT: Record<"pow" | "grape", string> = {
  pow: "bg-[color-mix(in_oklch,var(--color-pow)_18%,var(--color-card))]",
  grape: "bg-[color-mix(in_oklch,var(--color-grape)_24%,var(--color-card))]",
};

const PRESS = "transition-transform duration-100 motion-safe:active:translate-x-0.5 motion-safe:active:translate-y-0.5";

/** One line of the feed: icon coin, the announcer's sentence, who it is about, when. */
export function FeedItem({ event, season, compact = false, viewerId = null }: FeedItemProps) {
  const { league } = season;
  const players = league.players;
  const find = (id: string | null) => (id ? players.find((p) => p.participant.id === id) : undefined);
  const subject = find(event.participantId);
  const other = find(event.otherId);
  const prefer = [event.participantId, event.otherId];

  const title = rich(event.title, players, { prefer });
  const named = new Set(title.ids);
  const detail = !compact && event.detail ? rich(event.detail, players, { prefer, shown: named }) : null;
  detail?.ids.forEach((id) => named.add(id));
  // Anyone the event is about whose name the sentences never mention still gets their sticker.
  const unnamed = [subject, other].filter((p): p is PlayerStats => p !== undefined && !named.has(p.participant.id));
  const aboutYou = viewerId !== null && (named.has(viewerId) || event.participantId === viewerId || event.otherId === viewerId);

  const iso = new Date(event.atMs).toISOString();
  const href = subject ? `/p/${subject.participant.id}` : null;
  const stickers = unnamed.map((p) => <StickerAvatar key={p.participant.id} participant={p.participant} size={20} />);

  const wrap = (className: string, children: ReactNode) =>
    href ? (
      <Link href={href} prefetch={false} className={`${className} ${PRESS}`}>
        {children}
      </Link>
    ) : (
      <div className={className}>{children}</div>
    );

  if (compact) {
    return wrap(
      "flex min-h-11 items-center gap-2.5 rounded-[10px] py-1.5",
      <>
        <IconCoin name={event.icon} tone={event.tone} size={28} />
        {stickers}
        <p className="line-clamp-4 min-w-0 flex-1 text-[14px] font-extrabold leading-[1.3] lg:line-clamp-2">{title.nodes}</p>
        <span className="flex shrink-0 flex-col items-end gap-1">
          {event.provisional && <span className="chip face-fire !min-h-5 !px-2 !text-[10px]">For now</span>}
          <time dateTime={iso} className="caption num whitespace-nowrap text-[15px] font-semibold">
            {timeAgo(iso, league.nowMs)}
          </time>
        </span>
      </>,
    );
  }

  const accent = ACCENT[event.kind];
  const boss = event.kind === "boss" ? season.bosses[Number(event.id.split(":")[1]) - 1] : undefined;
  const hasChips = stickers.length > 0 || event.provisional || event.kind === "ghost" || aboutYou;

  return wrap(
    `plate relative grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-3 ${accent ? `p-3 sm:p-4 ${TINT[accent]}` : "plate-sm p-3 sm:px-4"}`,
    <>
      {/* Flat, not tilted: under the System filter these cards stack up, and a phone screen gets two tilted things at most. */}
      {accent === "grape" && <ForFun className="absolute -top-3 right-3 !rotate-0" />}

      <span className="col-start-1 row-span-2 row-start-1">
        {boss ? (
          // The boss itself, with the event's coin pinned to it. Paused: nothing loops outside the hero.
          <span className="relative block" data-paused="true" aria-hidden="true">
            <BossBlob boss={boss} mood={event.id.endsWith(":ko") ? "ko" : "smug"} size={56} />
            <span className="absolute -bottom-1 -right-1 flex">
              <IconCoin name={event.icon} tone={event.tone} size={24} />
            </span>
          </span>
        ) : (
          <IconCoin name={event.icon} tone={event.tone} size={36} />
        )}
      </span>

      <p className="col-span-2 col-start-2 row-start-1 text-[15px] font-extrabold leading-snug sm:col-span-1 lg:text-[16px]">{title.nodes}</p>

      {(detail || hasChips) && (
        <div className="col-start-2 row-start-2 mt-0.5 sm:col-span-2">
          {detail && <p className="caption">{detail.nodes}</p>}
          {hasChips && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {stickers}
              {event.provisional && <span className="chip face-fire">For now</span>}
              {event.kind === "ghost" && <span className="chip face-ko">Ghosting</span>}
              {aboutYou && <span className="chip face-frost">You</span>}
            </div>
          )}
        </div>
      )}

      {/* Phones: bottom right, beside the detail line. Wider screens: top right, beside the sentence. */}
      <time dateTime={iso} className="caption num col-start-3 row-start-2 mt-0.5 self-end whitespace-nowrap text-right text-[15px] font-semibold sm:row-start-1 sm:self-start">
        {timeAgo(iso, league.nowMs)}
      </time>
    </>,
  );
}
