/** Spring presets. "Stickers slapped on a cabinet": things land with a little overshoot and a thud. */
export const spring = {
  /** Taps, toggles, chips. */
  snappy: { type: "spring", stiffness: 520, damping: 30, mass: 0.8 },
  /** Stickers, SFX, badges: about 15% overshoot. */
  bouncy: { type: "spring", stiffness: 380, damping: 18, mass: 1 },
  /** Cards and leaderboard rows changing place. */
  chunky: { type: "spring", stiffness: 260, damping: 24, mass: 1.1 },
  /** Karts, bars, HP: slow and smooth. */
  glide: { type: "spring", stiffness: 120, damping: 20, mass: 1 },
} as const;

/** Seconds between list items arriving; cap the staggered items at eight. */
export const STAGGER = 0.045;
