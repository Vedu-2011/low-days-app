import type { LevelReading } from "../schema";
import { addDays, diffDays } from "../dates";
import { freshnessFromAge, type Pathogen, type Level } from "../levels";

const WEEK_LAST_DAY_OFFSET = 6;

/** A CDC week row → the app's reading. asOf = the Saturday that ends the CDC week; freshness = its age on `today` (7 / 14 day rule). */
export function toReading(
  row: { week_start: string; pathogen: Pathogen; level: Level; n_sites: number },
  scope: "county" | "state",
  id: string,
  today: string,
  fallbackFrom?: "county",
): LevelReading {
  const asOf = addDays(row.week_start, WEEK_LAST_DAY_OFFSET);
  return {
    scope, fips_or_state: id, pathogen: row.pathogen, week_start: row.week_start, level: row.level, n_sites: row.n_sites,
    asOf, freshness: freshnessFromAge(diffDays(asOf, today)), ...(fallbackFrom ? { fallbackFrom } : {}),
  };
}

/**
 * The newest reading per virus that CDC has already published (its week has ended by `today`).
 * Used for the "CDC week of …" banner. It is a "so far" line, not a forecast, and never feeds a later day.
 */
export function newestPublished(readings: readonly LevelReading[], today: string): LevelReading[] {
  const out: LevelReading[] = [];
  for (const pathogen of ["FluA", "COVID", "RSV"] as const) {
    const mine = readings.filter((r) => r.pathogen === pathogen && r.asOf <= today);
    const top = mine.sort((a, b) => b.week_start.localeCompare(a.week_start) || Number(!!a.fallbackFrom) - Number(!!b.fallbackFrom))[0];
    if (top) out.push(top);
  }
  return out;
}
