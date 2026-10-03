import { identity, initialsOf, playerNumber, SHAPE_PATHS } from "@/lib/identity";
import type { Participant } from "@/lib/types";

import { Crown } from "./glyphs";

export type Freshness = "today" | "yesterday" | "ghost";

interface StickerAvatarProps {
  participant: Pick<Participant, "name" | "colorIndex">;
  /** Rendered width and height in px. Use 20, 26, 36, 48, 72 or 128. */
  size?: number;
  /** Wears the daily crown (yesterday's winner). */
  crown?: boolean;
  /** Shows a sync dot: logged today, only yesterday, or ghosting. */
  freshness?: Freshness;
  /** Degrees of tilt, for stickers that should look hand-placed. Keep within ±6. */
  tilt?: number;
  className?: string;
}

const DOT: Record<Freshness, string> = { today: "var(--color-go)", yesterday: "var(--color-fire)", ghost: "var(--color-ko)" };
const DOT_TITLE: Record<Freshness, string> = { today: "Logged today", yesterday: "Nothing logged yet today", ghost: "Has not logged for over a day" };

/**
 * A player's die-cut sticker: their colour, their shape, their initials.
 * Shape and initials carry identity as well as colour, so it survives 20px and colour blindness.
 */
export function StickerAvatar({ participant, size = 36, crown = false, freshness, tilt = 0, className }: StickerAvatarProps) {
  const id = identity(participant.colorIndex);
  const path = SHAPE_PATHS[id.shape];
  const small = size < 28;
  const dot = Math.max(8, Math.round(size * 0.26));

  return (
    <span
      data-player={playerNumber(participant.colorIndex)}
      className={`relative inline-block shrink-0 align-middle ${className ?? ""}`}
      style={{ width: size, height: size, rotate: tilt ? `${tilt}deg` : undefined }}
      role="img"
      aria-label={participant.name}
    >
      <svg viewBox="0 0 64 64" width={size} height={size} className="block overflow-visible" aria-hidden="true" strokeLinejoin="round">
        <g transform="translate(32 32) scale(0.84) translate(-32 -32)">
          {!small && <path d={path} fill="#fff" stroke="#fff" strokeWidth="12" />}
          <path d={path} fill="var(--p)" stroke="var(--color-ink)" strokeWidth={small ? 7 : 6} />
          <path d={path} fill="var(--p)" />
        </g>
        {!small && (
          <text x="32" y="33.5" textAnchor="middle" dominantBaseline="central" fontSize="21" fill="var(--p-ink)" style={{ fontFamily: "var(--font-display)" }}>
            {initialsOf(participant.name)}
          </text>
        )}
      </svg>

      {crown && (
        <span className="absolute left-1/2 -translate-x-1/2 -rotate-6" style={{ top: -size * 0.3, width: size * 0.56 }} aria-hidden="true">
          <Crown />
        </span>
      )}
      {freshness && (
        <span
          className="absolute rounded-full border-2 border-ink"
          style={{ right: -2, bottom: -2, width: dot, height: dot, background: DOT[freshness] }}
          title={DOT_TITLE[freshness]}
        />
      )}
    </span>
  );
}

/** Whether a player has logged today, only yesterday, or is ghosting. */
export function freshnessOf(player: { today: number; yesterday: number }, live: boolean): Freshness {
  if (!live || player.today > 0) return "today";
  return player.yesterday > 0 ? "yesterday" : "ghost";
}
