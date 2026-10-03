import type { CSSProperties } from "react";

/**
 * The small hand-drawn glyphs. Everything else is a lucide icon.
 * "Ink" inside illustrations is always #17132a: stickers are lit objects, the same in both themes.
 */

const INK = "#17132a";

/** The rupee sign, drawn so it matches the numeral face at any size. Inherits the text colour. */
export function Rupee({ size = 24, className, style }: { size?: number; className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 24 32" width={(size * 24) / 32} height={size} className={className} style={style} fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 4H20M4 11H20M4 4H9C16 4 16 18 9 18H4M4 18L15 30" />
    </svg>
  );
}

/** The daily crown. Grape, not gold: it is a for-fun award, and gold means money. */
export function Crown({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 20" className={`block w-full ${className ?? ""}`} aria-hidden="true" strokeLinejoin="round">
      <path d="M2 18L4 6L10 12L14 3L18 12L24 6L26 18Z" fill="var(--color-grape)" stroke={INK} strokeWidth="2.5" />
      <circle cx="4" cy="6" r="1.5" fill="#fff6e0" />
      <circle cx="14" cy="3" r="1.5" fill="#fff6e0" />
      <circle cx="24" cy="6" r="1.5" fill="#fff6e0" />
    </svg>
  );
}

/** The gold coin that marks rank 1 in the money table. */
export function MoneyCoin({ size = 20 }: { size?: number }) {
  return (
    <span className="inline-flex shrink-0 items-center justify-center rounded-full border-2 border-ink bg-jackpot text-ink" style={{ width: size, height: size }} aria-hidden="true">
      <Rupee size={size * 0.5} />
    </span>
  );
}

const FLAME_PATH = "M12 1C14 8 22 12 22 21A10 10 0 0 1 2 21C2 15 6 13 7 8C9 11 10 12 11 12C11 8 11 4 12 1Z";
const FLAME_FILL: [outer: string, inner: string][] = [
  ["none", "none"],
  ["#ff8a1f", "#fff1b8"],
  ["#ff8a1f", "#fff1b8"],
  ["#6cc4ff", "#ffffff"],
  ["#7a5cff", "#ff5da2"],
  ["#fff6e0", "#ffd23f"],
  ["#ff5da2", "#ffd23f"],
];

/** The streak flame. `tier` 0 is an outline; 1–6 change colour as the streak grows (3, 7, 14, 30, 60, 92 days). */
export function Flame({ tier = 1, size = 24, className }: { tier?: number; size?: number; className?: string }) {
  const [outer, inner] = FLAME_FILL[Math.max(0, Math.min(6, tier))];
  return (
    <svg viewBox="0 0 24 32" width={(size * 24) / 32} height={size} className={`inline-block shrink-0 ${className ?? ""}`} aria-hidden="true" strokeLinejoin="round">
      <path d={FLAME_PATH} fill={outer} stroke={tier === 0 ? "currentColor" : INK} strokeWidth="2.5" />
      {tier > 0 && <path d={FLAME_PATH} fill={inner} transform="translate(12 24) scale(0.55) translate(-12 -24)" />}
      {tier >= 2 && (
        <>
          <circle cx="3" cy="6" r="1.4" fill={INK} />
          <circle cx="21" cy="4" r="1.4" fill={INK} />
        </>
      )}
    </svg>
  );
}

/** The snow drift that sits on the top edge of a card or bar. Decorative. Parent must be `relative`. */
export function SnowCap({ className }: { className?: string }) {
  const top = "M0 14Q10 2 28 8T64 6T104 10T150 5T200 9T250 4T296 8Q312 4 320 14";
  return (
    <svg viewBox="0 0 320 24" preserveAspectRatio="none" className={`pointer-events-none absolute inset-x-0 -top-3 z-[2] h-6 w-full ${className ?? ""}`} aria-hidden="true">
      <path d={`${top}V24H0Z`} fill="#fff" />
      <path d={top} fill="none" stroke="var(--color-edge)" strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
