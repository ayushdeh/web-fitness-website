/**
 * The heat ramp: cold blue to fire orange. The same thresholds for every
 * player, used by heatmap cells, mini day cells and step bars.
 */
export const HEAT = ["var(--color-line)", "var(--color-heat-1)", "var(--color-heat-2)", "var(--color-heat-3)", "var(--color-heat-4)", "var(--color-heat-5)"] as const;

/** 0 none, 1 under 5k, 2 under 10k, 3 goal hit, 4 from 15k, 5 from 20k. */
export function heatLevel(steps: number): 0 | 1 | 2 | 3 | 4 | 5 {
  if (steps <= 0) return 0;
  if (steps < 5000) return 1;
  if (steps < 10_000) return 2;
  if (steps < 15_000) return 3;
  if (steps < 20_000) return 4;
  return 5;
}

/** Background colour for a day with this many steps. Heat cells always carry ink text. */
export function heatColor(steps: number): string {
  return HEAT[heatLevel(steps)];
}
