import type { Tone } from "@/lib/game";

const FILL: Record<Tone, string> = {
  jackpot: "#ffd23f",
  pow: "#ff5da2",
  grape: "#7a5cff",
  arcade: "#2f66f0",
  go: "#2ed47a",
  fire: "#ff8a1f",
  ko: "#ff4b3e",
  frost: "#cdebff",
  ice: "#6cc4ff",
};

function burst(spikes: number, outer: number, inner: number): string {
  return Array.from({ length: spikes * 2 }, (_, i) => {
    const r = i % 2 ? inner : outer;
    const a = (i * Math.PI) / spikes - Math.PI / 2;
    // Squashed vertically so it reads as a comic-book burst, not a badge.
    return `${i ? "L" : "M"}${(100 + r * Math.cos(a)).toFixed(1)} ${(70 + r * Math.sin(a) * 0.7).toFixed(1)}`;
  }).join("") + "Z";
}

const BURST = burst(14, 96, 74);

interface SfxProps {
  /** The shout: K.O., LEAPFROG, COMBO x7, CHA-CHING. Keep it to a few characters. */
  word: string;
  /** pow: K.O. / overtake. go: leapfrog / new best. fire: combo. jackpot: money. grape: crown / boss. ice: cold. */
  tone?: Tone;
  /** Rendered width in px. */
  size?: number;
  className?: string;
}

/** A comic starburst with outlined display type. For celebrations only; at most one on screen. */
export function Sfx({ word, tone = "pow", size = 200, className }: SfxProps) {
  const fontSize = word.length <= 5 ? 44 : word.length <= 9 ? 34 : 26;
  const text = { x: 100, y: 72, textAnchor: "middle" as const, dominantBaseline: "central" as const, fontSize, style: { fontFamily: "var(--font-display)" } };
  return (
    <svg viewBox="0 0 200 140" width={size} height={(size * 140) / 200} className={`block overflow-visible ${className ?? ""}`} style={{ rotate: "-6deg" }} role="img" aria-label={word} strokeLinejoin="round">
      <path d={BURST} fill="#17132a" transform="translate(5 5)" />
      <path d={BURST} fill="#fff" stroke="#fff" strokeWidth="10" />
      <path d={BURST} fill={FILL[tone]} stroke="#17132a" strokeWidth="4" />
      <text {...text} fill="none" stroke="#fff" strokeWidth="12">{word}</text>
      <text {...text} fill="none" stroke="#17132a" strokeWidth="7">{word}</text>
      <text {...text} fill={tone === "jackpot" || tone === "frost" ? "#ff5da2" : "#ffd23f"}>{word}</text>
    </svg>
  );
}
