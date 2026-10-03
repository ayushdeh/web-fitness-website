/**
 * Player identity: every player gets a colour AND a die-cut shape, so they can
 * be told apart by people who do not see colour well, and at 20px.
 */

export type ShapeName =
  | "circle"
  | "squircle"
  | "starburst"
  | "hexagon"
  | "diamond"
  | "shield"
  | "blob"
  | "flower"
  | "cloud"
  | "ticket"
  | "cog"
  | "pentagon";

export interface Identity {
  name: string;
  color: string;
  shape: ShapeName;
  /** Colour of text or glyphs placed on top of the fill. */
  on: string;
}

const INK = "#17132a";
const PAPER = "#fff6e0";

export const IDENTITIES: Identity[] = [
  { name: "Tomato", color: "#ff5a4f", shape: "circle", on: INK },
  { name: "Tangerine", color: "#ff9a3d", shape: "squircle", on: INK },
  { name: "Lime", color: "#b8e040", shape: "starburst", on: INK },
  { name: "Jade", color: "#1fbf8f", shape: "hexagon", on: INK },
  { name: "Aqua", color: "#35c9e8", shape: "diamond", on: INK },
  { name: "Cobalt", color: "#3f6bff", shape: "shield", on: PAPER },
  { name: "Violet", color: "#8b6cff", shape: "blob", on: PAPER },
  { name: "Orchid", color: "#d65cf0", shape: "flower", on: INK },
  { name: "Bubblegum", color: "#ff7ab8", shape: "cloud", on: INK },
  { name: "Cocoa", color: "#b07a52", shape: "ticket", on: INK },
  { name: "Steel", color: "#8c97b5", shape: "cog", on: INK },
  { name: "Plum", color: "#a2467e", shape: "pentagon", on: PAPER },
];

export function identity(colorIndex: number): Identity {
  return IDENTITIES[((colorIndex % IDENTITIES.length) + IDENTITIES.length) % IDENTITIES.length];
}

/** The value for a `data-player` attribute (1–12), which sets the CSS variables --p, --p-ink and --p-tint. */
export function playerNumber(colorIndex: number): number {
  return (((colorIndex % IDENTITIES.length) + IDENTITIES.length) % IDENTITIES.length) + 1;
}

/** Two letters for the sticker: "Ayush" → "AY", "Rhea K" → "RK". */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const letters = words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2);
  return letters.toUpperCase();
}

function polar(cx: number, cy: number, r: number, turns: number): string {
  const angle = turns * Math.PI * 2 - Math.PI / 2;
  return `${(cx + r * Math.cos(angle)).toFixed(1)} ${(cy + r * Math.sin(angle)).toFixed(1)}`;
}

function polygon(points: number, r: number): string {
  return `M${Array.from({ length: points }, (_, i) => polar(32, 32, r, i / points)).join("L")}Z`;
}

function burst(spikes: number, outer: number, inner: number): string {
  return `M${Array.from({ length: spikes * 2 }, (_, i) => polar(32, 32, i % 2 ? inner : outer, i / (spikes * 2))).join("L")}Z`;
}

/** A circle whose edge is a ring of `bumps` outward arcs. */
function scallop(bumps: number, r: number): string {
  const chord = 2 * r * Math.sin(Math.PI / bumps);
  const arc = (chord / 2) * 1.08;
  const points = Array.from({ length: bumps }, (_, i) => polar(32, 32, r, i / bumps));
  return `M${points[0]}${points
    .slice(1)
    .concat(points[0])
    .map((p) => `A${arc.toFixed(1)} ${arc.toFixed(1)} 0 0 1 ${p}`)
    .join("")}Z`;
}

/** Outline paths in a 64×64 box, drawn with round joins. */
export const SHAPE_PATHS: Record<ShapeName, string> = {
  circle: "M32 5a27 27 0 1 0 0 54a27 27 0 1 0 0-54Z",
  squircle: "M19 5h26a14 14 0 0 1 14 14v26a14 14 0 0 1-14 14H19A14 14 0 0 1 5 45V19A14 14 0 0 1 19 5Z",
  starburst: burst(8, 29, 22),
  hexagon: polygon(6, 29),
  diamond: "M32 3L61 32L32 61L3 32Z",
  shield: "M8 7h48v27c0 13-9 21-24 26C17 55 8 47 8 34Z",
  blob: "M34 5c12-1 22 7 25 18s0 24-9 30-24 8-34 1S3 36 7 24 22 6 34 5Z",
  flower: scallop(6, 20),
  cloud: scallop(9, 23),
  ticket: "M5 12h54v13a7 7 0 0 0 0 14v13H5V39a7 7 0 0 0 0-14Z",
  cog: burst(10, 29, 23),
  pentagon: polygon(5, 30),
};
