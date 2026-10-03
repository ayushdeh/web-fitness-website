import type { ReactNode } from "react";

import { badgeDef, type BossDef, type Rarity } from "@/lib/game";
import { playerNumber } from "@/lib/identity";
import type { Participant } from "@/lib/types";

import { Icon } from "./Icon";
import { StickerAvatar } from "./StickerAvatar";

/* Illustrated objects: the gauge ring, badge stickers, bosses and sleds. Server components. */

const INK = "#17132a";

/* ───────────────────────────── Ring ───────────────────────────── */

interface RingProps {
  value: number;
  goal: number;
  /** Rendered width and height in px. */
  size?: number;
  /** Content for the centre, e.g. today's steps. */
  children?: ReactNode;
}

/** A progress ring towards the daily goal. Ice-blue until the goal is hit, then green. */
export function Ring({ value, goal, size = 72, children }: RingProps) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(goal, 1)) * 100));
  const done = value >= goal;
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }} role="img" aria-label={`${Math.round(pct)}% of today's ${goal.toLocaleString("en-IN")} step goal`}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r="42" fill="none" stroke={INK} strokeWidth="16" />
        <circle cx="50" cy="50" r="42" fill="none" stroke="#fff" strokeWidth="10" />
        <circle cx="50" cy="50" r="42" fill="none" stroke={done ? "var(--color-go)" : "var(--color-ice)"} strokeWidth="10" strokeLinecap="round" pathLength={100} strokeDasharray={`${pct} 100`} />
      </svg>
      <span className="relative flex flex-col items-center leading-none">{children}</span>
    </span>
  );
}

/* ───────────────────────────── BadgeSticker ───────────────────────────── */

function polar(points: number, radius: (i: number) => number): string {
  return Array.from({ length: points }, (_, i) => {
    const a = (i / points) * Math.PI * 2 - Math.PI / 2;
    const r = radius(i);
    return `${i ? "L" : "M"}${(48 + r * Math.cos(a)).toFixed(1)} ${(48 + r * Math.sin(a)).toFixed(1)}`;
  }).join("") + "Z";
}

const CIRCLE = polar(48, () => 40);
const FRAME: Record<Rarity, string> = {
  common: CIRCLE,
  rare: polar(96, (i) => 40 + 3 * Math.cos((16 * i * Math.PI * 2) / 96)),
  epic: "M48 6L84 18V46C84 68 68 82 48 90C28 82 12 68 12 46V18Z",
  legendary: polar(32, (i) => (i % 2 ? 37 : 44)),
  cursed: CIRCLE,
};
const FACE: Record<Rarity, { fill: string; glyph: string }> = {
  common: { fill: "#cdebff", glyph: INK },
  rare: { fill: "#2ed47a", glyph: INK },
  epic: { fill: "#7a5cff", glyph: "#fff6e0" },
  legendary: { fill: "#fff6e0", glyph: INK },
  cursed: { fill: INK, glyph: "#fff6e0" },
};

interface BadgeStickerProps {
  /** A badge id from lib/game.ts BADGES. */
  id: string;
  earned: boolean;
  /** 0–1 progress ring for a locked sticker. */
  progress?: number;
  /** Rendered width and height in px. */
  size?: number;
  className?: string;
}

/** A sticker for the book: frame by rarity, lucide glyph in the middle. Locked ones are a dashed blank with a progress ring. */
export function BadgeSticker({ id, earned, progress = 0, size = 72, className }: BadgeStickerProps) {
  const def = badgeDef(id);
  const frame = FRAME[def.rarity];
  const face = FACE[def.rarity];
  return (
    <span className={`relative inline-flex shrink-0 items-center justify-center ${className ?? ""}`} style={{ width: size, height: size }} role="img" aria-label={`${def.name}${earned ? "" : " (locked)"}`}>
      <svg viewBox="0 0 96 96" className="absolute inset-0 overflow-visible" strokeLinejoin="round" aria-hidden="true">
        {earned ? (
          <>
            {def.rarity === "epic" && <path d="M20 70L10 92L24 86L30 94L36 74ZM76 70L86 92L72 86L66 94L60 74Z" fill="#ff5da2" stroke={INK} strokeWidth="3" />}
            <path d={frame} fill={INK} transform="translate(3 3)" />
            <path d={frame} fill="#fff" stroke="#fff" strokeWidth="8" />
            <path d={frame} fill={face.fill} stroke={INK} strokeWidth="3" />
            {def.rarity === "common" && <circle cx="48" cy="48" r="32" fill="none" stroke={INK} strokeWidth="2" strokeDasharray="1 5" strokeLinecap="round" />}
            {def.rarity === "legendary" && <circle cx="48" cy="48" r="30" fill="#ffd23f" stroke={INK} strokeWidth="2" />}
            {def.rarity === "cursed" && (
              <>
                <circle cx="48" cy="48" r="34" fill="none" stroke="#ff4b3e" strokeWidth="4" />
                <path d="M30 20L44 40L38 52" fill="none" stroke="#ff4b3e" strokeWidth="2.5" strokeLinecap="round" />
              </>
            )}
          </>
        ) : (
          <>
            <path d={frame} fill="var(--color-line)" stroke="var(--color-edge)" strokeWidth="2" strokeDasharray="4 4" />
            <circle cx="48" cy="48" r="45" fill="none" stroke="var(--color-arcade)" strokeWidth="4" strokeLinecap="round" pathLength={100} strokeDasharray={`${Math.round(Math.max(0, Math.min(1, progress)) * 100)} 100`} transform="rotate(-90 48 48)" />
          </>
        )}
      </svg>
      {earned ? (
        <span className="relative" style={{ color: face.glyph }}>
          <Icon name={def.icon} size={Math.round(size * 0.38)} strokeWidth={2.75} />
        </span>
      ) : (
        <span className="display relative text-text-2" style={{ fontSize: size * 0.3 }}>
          ?
        </span>
      )}
    </span>
  );
}

export const RARITY_LABEL: Record<Rarity, string> = { common: "Common", rare: "Rare", epic: "Epic", legendary: "Legendary", cursed: "Cursed" };
export const RARITY_TONE: Record<Rarity, "frost" | "go" | "grape" | "jackpot" | "ink"> = { common: "frost", rare: "go", epic: "grape", legendary: "jackpot", cursed: "ink" };

/* ───────────────────────────── BossBlob ───────────────────────────── */

const BODY: Record<BossDef["body"], string> = {
  blob: "M24 110C16 60 44 24 80 24C116 24 144 60 136 110C132 136 108 144 80 144C52 144 28 136 24 110Z",
  spiky:
    Array.from({ length: 24 }, (_, i) => {
      const r = i % 2 ? 50 : 62;
      const a = (i / 24) * Math.PI * 2 - Math.PI / 2;
      return `${i ? "L" : "M"}${(80 + r * Math.cos(a)).toFixed(1)} ${(84 + r * Math.sin(a)).toFixed(1)}`;
    }).join("") + "Z",
  tall: "M80 16C100 16 116 32 116 52V108C116 128 100 144 80 144C60 144 44 128 44 108V52C44 32 60 16 80 16Z",
};

interface BossBlobProps {
  boss: Pick<BossDef, "body" | "color" | "icon" | "horns" | "fangs" | "name">;
  /** idle bobs; smug half-closes its eyes; enraged goes red-browed; ko tips over with X eyes. */
  mood?: "idle" | "smug" | "enraged" | "ko";
  size?: number;
  className?: string;
}

/** A weekly boss, built from one rig: three silhouettes, a colour, and a prop on its belly. */
export function BossBlob({ boss, mood = "idle", size = 120, className }: BossBlobProps) {
  const ko = mood === "ko";
  const brow = mood === "enraged" ? "#ff4b3e" : INK;
  return (
    <span className={`relative inline-block shrink-0 ${className ?? ""}`} style={{ width: size, height: size }} role="img" aria-label={`${boss.name}${ko ? ", knocked out" : ""}`}>
      <svg viewBox="0 0 160 160" className={`absolute inset-0 overflow-visible ${ko ? "" : "animate-bob"}`} style={ko ? { rotate: "90deg", scale: "0.8" } : undefined} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {boss.horns && <path d="M50 30L44 8L62 24ZM110 30L116 8L98 24Z" fill="#fff6e0" stroke={INK} strokeWidth="3" />}
        <path d={BODY[boss.body]} fill={INK} transform="translate(5 5)" />
        <path d={BODY[boss.body]} fill={boss.color} stroke={INK} strokeWidth="5" />
        {ko ? (
          <path d="M52 56l16 16M68 56L52 72M92 56l16 16M108 56L92 72" stroke={INK} strokeWidth="5" fill="none" />
        ) : (
          <>
            <circle cx="60" cy="64" r="11" fill="#fff" stroke={INK} strokeWidth="3" />
            <circle cx="100" cy="64" r="11" fill="#fff" stroke={INK} strokeWidth="3" />
            <circle cx="61" cy="65" r="4.5" fill={INK} />
            <circle cx="101" cy="65" r="4.5" fill={INK} />
            {mood === "smug" && <path d="M48 58h24M88 58h24" stroke={boss.color} strokeWidth="11" />}
            {mood === "smug" && <path d="M49 63h22M89 63h22" stroke={INK} strokeWidth="3" />}
            <path d="M48 46L70 54M112 46L90 54" stroke={brow} strokeWidth="5" fill="none" />
          </>
        )}
        <path d={ko ? "M62 90H98" : mood === "smug" ? "M60 86Q84 98 102 82" : "M58 84Q80 96 102 84"} stroke={INK} strokeWidth="4" fill="none" />
        {boss.fangs && !ko && <path d="M66 89l4 10 4-9ZM86 90l4 9 4-10Z" fill="#fff" stroke={INK} strokeWidth="2.5" />}
        <circle cx="80" cy="116" r="20" fill="#fff" stroke={INK} strokeWidth="3" />
      </svg>
      {/* the prop sits in the belly bubble */}
      <span className={`absolute text-ink ${ko ? "hidden" : "animate-bob"}`} style={{ left: "50%", top: "72.5%", translate: "-50% -50%" }}>
        <Icon name={boss.icon} size={Math.round(size * 0.16)} strokeWidth={2.75} />
      </span>
    </span>
  );
}

/* ───────────────────────────── Sled ───────────────────────────── */

interface SledProps {
  participant: Pick<Participant, "name" | "colorIndex">;
  /** Rendered width in px: 64 on desktop lanes, 48 on mobile. */
  size?: number;
  /** Speed lines behind the sled, shown when the player has gained ground today. */
  gaining?: boolean;
  className?: string;
}

/** A player's sled on the snow track: their sticker riding a deck in their colour. Faces right. */
export function Sled({ participant, size = 56, gaining = false, className }: SledProps) {
  const rider = Math.round(size * 0.46);
  return (
    <span data-player={playerNumber(participant.colorIndex)} className={`relative inline-block shrink-0 ${className ?? ""}`} style={{ width: size, height: (size * 40) / 64 }}>
      <svg viewBox="0 0 64 40" className="absolute inset-0 overflow-visible" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {gaining && <path d="M-6 14H4M-10 20H4M-4 26H4" stroke="var(--color-text)" strokeWidth="2.5" />}
        <path d="M6 34H50Q60 34 60 24" stroke={INK} strokeWidth="6.5" fill="none" />
        <path d="M6 34H50Q60 34 60 24" stroke="#fff6e0" strokeWidth="2.5" fill="none" />
        <path d="M16 34V26M42 34V26" stroke={INK} strokeWidth="3" />
        <rect x="8" y="20" width="42" height="8" rx="4" fill="var(--p)" stroke={INK} strokeWidth="3" />
      </svg>
      <span className="absolute" style={{ left: size * 0.44 - rider / 2, top: -rider * 0.42 }}>
        <StickerAvatar participant={participant} size={rider} />
      </span>
    </span>
  );
}
