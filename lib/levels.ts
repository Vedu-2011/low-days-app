// CDC wastewater viral activity level (WVAL) cut-offs. Source: spec/fixtures/virus-levels.json (from ct2's research pack).
// Rule: value > cutoff moves up; value == cutoff stays in the lower level.
export const PATHOGENS = ["FluA", "COVID", "RSV"] as const;
export type Pathogen = (typeof PATHOGENS)[number];

export const LEVELS = ["Very Low", "Low", "Moderate", "High", "Very High"] as const;
export type Level = (typeof LEVELS)[number];

export const WVAL_CUTOFFS: Record<Pathogen, readonly [number, number, number, number]> = {
  FluA: [2.4, 5.5, 10.2, 15.6],
  COVID: [2.6, 4.9, 7.9, 11.6],
  RSV: [1.7, 3.4, 5.4, 8.1],
};

export function levelFromWval(pathogen: Pathogen, wval: number): Level {
  const cuts = WVAL_CUTOFFS[pathogen];
  const idx = cuts.filter((c) => wval > c).length;
  return LEVELS[idx];
}

// Freshness (7 / 14 day rule) lives with the day logic in lib/rules/buildDays.ts.
export { freshnessFromAge } from "./rules/buildDays";
export type { Freshness } from "./rules/types";

export function isHigh(level: Level): boolean {
  return level === "High" || level === "Very High";
}

export function worstLevel(levels: Level[]): Level | null {
  if (levels.length === 0) return null;
  return levels.reduce((a, b) => (LEVELS.indexOf(b) > LEVELS.indexOf(a) ? b : a));
}
