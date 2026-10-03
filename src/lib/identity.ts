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

/**
 * Outline paths in a 64×64 box, drawn with round joins. They are written out as literals
 * (not computed) so the server and the browser always render the identical string.
 */
export const SHAPE_PATHS: Record<ShapeName, string> = {
  circle: "M32 5a27 27 0 1 0 0 54a27 27 0 1 0 0-54Z",
  squircle: "M19 5h26a14 14 0 0 1 14 14v26a14 14 0 0 1-14 14H19A14 14 0 0 1 5 45V19A14 14 0 0 1 19 5Z",
  starburst: "M32 3L40.4 11.7L52.5 11.5L52.3 23.6L61 32L52.3 40.4L52.5 52.5L40.4 52.3L32 61L23.6 52.3L11.5 52.5L11.7 40.4L3 32L11.7 23.6L11.5 11.5L23.6 11.7Z",
  hexagon: "M32 3L57.1 17.5L57.1 46.5L32 61L6.9 46.5L6.9 17.5Z",
  diamond: "M32 3L61 32L32 61L3 32Z",
  shield: "M8 7h48v27c0 13-9 21-24 26C17 55 8 47 8 34Z",
  blob: "M34 5c12-1 22 7 25 18s0 24-9 30-24 8-34 1S3 36 7 24 22 6 34 5Z",
  flower: "M32 12A10.8 10.8 0 0 1 49.3 22A10.8 10.8 0 0 1 49.3 42A10.8 10.8 0 0 1 32 52A10.8 10.8 0 0 1 14.7 42A10.8 10.8 0 0 1 14.7 22A10.8 10.8 0 0 1 32 12Z",
  cloud: "M32 9A8.5 8.5 0 0 1 46.8 14.4A8.5 8.5 0 0 1 54.7 28A8.5 8.5 0 0 1 51.9 43.5A8.5 8.5 0 0 1 39.9 53.6A8.5 8.5 0 0 1 24.1 53.6A8.5 8.5 0 0 1 12.1 43.5A8.5 8.5 0 0 1 9.3 28A8.5 8.5 0 0 1 17.2 14.4A8.5 8.5 0 0 1 32 9Z",
  ticket: "M5 12h54v13a7 7 0 0 0 0 14v13H5V39a7 7 0 0 0 0-14Z",
  cog: "M32 3L39.1 10.1L49 8.5L50.6 18.5L59.6 23L55 32L59.6 41L50.6 45.5L49 55.5L39.1 53.9L32 61L24.9 53.9L15 55.5L13.4 45.5L4.4 41L9 32L4.4 23L13.4 18.5L15 8.5L24.9 10.1Z",
  pentagon: "M32 2L60.5 22.7L49.6 56.3L14.4 56.3L3.5 22.7Z",
};
