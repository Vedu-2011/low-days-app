import { z } from "zod";
import { isRealISODate } from "../rules/dates";
import { validateCycles, type Cycle } from "../rules/schema";
import { LEVELS, PATHOGENS } from "../levels";

// The app's data shapes. Cycle, DayRisk, DayState and LevelReading are defined once, next to the day logic, in lib/rules.
export type { Cycle, CareTeamWindow } from "../rules/schema";
export type { DayRisk, DayState, Immune, WhyLine } from "../rules/buildDays";
export type { LevelReading } from "../rules/types";

export const IsoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Please use the date format YYYY-MM-DD.")
  .refine(isRealISODate, "That is not a real calendar date.");

export const SiteLevelSchema = z.object({
  county_fips: z.string().regex(/^\d{5}$/),
  county: z.string(),
  state: z.string().length(2),
  week_start: IsoDate,
  pathogen: z.enum(PATHOGENS),
  level: z.enum(LEVELS),
  median_wval: z.number(),
  n_sites: z.number().int().nonnegative(),
  pop_served: z.number().nonnegative().optional(),
  stale_flag: z.enum(["", "fresh", "a_little_old", "cant_tell"]).optional(),
});
export type SiteLevel = z.infer<typeof SiteLevelSchema>;

export type ParseCyclesResult = { ok: true; cycles: Cycle[] } | { ok: false; error: string };

/** Checks every date (real, within a year, not 60+ days ago), removes duplicates, sorts. Never throws; the first problem comes back as a friendly sentence. */
export function parseCycles(raw: unknown[], today: string): ParseCyclesResult {
  const { cycles, rejected } = validateCycles(raw, today);
  if (rejected.length) return { ok: false, error: rejected[0]!.message };
  return { ok: true, cycles };
}
