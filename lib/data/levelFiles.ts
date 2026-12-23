import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { LEVELS } from "../levels";
import { dataMode, type DataMode } from "../config";

// The live level files from the data lane: public-data/levels/<ST>.json (county series), states.json, meta.json.
// LD_DATA=snapshot reads the frozen copy instead (public-data/snapshot/levels), so a demo video never changes.
export function levelsDir(mode: DataMode = dataMode()): string {
  const parts = mode === "snapshot" ? ["public-data", "snapshot", "levels"] : ["public-data", "levels"];
  // turbopackIgnore: these are runtime reads of known folders; without it the bundler traces the whole project.
  return path.join(/*turbopackIgnore: true*/ process.cwd(), ...parts);
}

const Row = z.object({ level: z.enum(LEVELS), n_sites: z.number(), week_start: z.string() }).passthrough();
const Series = z.record(z.string(), z.array(Row));

const StateFile = z.object({
  asOf: z.string(),
  counties: z.record(z.string(), z.object({ name: z.string(), series: Series }).passthrough()),
}).passthrough();

const StatesFile = z.object({
  asOf: z.string(),
  states: z.record(z.string(), z.object({ fallback: z.string(), series: Series }).passthrough()),
}).passthrough();

const MetaFile = z.object({
  asOf: z.string(),
  newestWeekStart: z.string(),
  findings: z.object({
    coverage: z.object({
      fallback: z.object({ state_others: z.object({ same_level_pct: z.number(), high_plus_missed_pct: z.number() }) }),
    }),
  }),
}).passthrough();

export type SeriesRows = z.infer<typeof Series>;
export interface StateFallbackTest { sameLevelPct: number; highMissedPct: number }
export interface LevelsMeta { asOf: string; newestWeekStart: string; stateFallbackTest: StateFallbackTest }

const cache = new Map<string, unknown>();
function readJson<T>(file: string, schema: z.ZodType<T>): T {
  const full = path.join(levelsDir(), file);
  if (!cache.has(full)) cache.set(full, schema.parse(JSON.parse(fs.readFileSync(full, "utf8"))));
  return cache.get(full) as T;
}

export function loadMeta(): LevelsMeta {
  const m = readJson("meta.json", MetaFile);
  const t = m.findings.coverage.fallback.state_others;
  return { asOf: m.asOf, newestWeekStart: m.newestWeekStart, stateFallbackTest: { sameLevelPct: t.same_level_pct, highMissedPct: t.high_plus_missed_pct } };
}

/** County series, or null when the state has no file or the county has no site. */
export function loadCountySeries(stateCode: string, fips: string): SeriesRows | null {
  if (!/^[A-Z]{2}$/.test(stateCode)) return null;
  if (!fs.existsSync(path.join(levelsDir(), `${stateCode}.json`))) return null;
  return readJson(`${stateCode}.json`, StateFile).counties[fips]?.series ?? null;
}

/** State series when the data lane marked the state fallback "ok"; null means can't tell (e.g. ND). */
export function loadStateSeries(stateCode: string): SeriesRows | null {
  const s = readJson("states.json", StatesFile).states[stateCode];
  return s && s.fallback === "ok" ? s.series : null;
}
