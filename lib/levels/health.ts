import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { dataMode, todayIso, type DataMode } from "../config";
import { diffDays, addDays } from "../dates";
import { levelsDir } from "../data/levelFiles";
import { freshnessFromAge, type Freshness } from "../levels";

const WEEK_LAST_DAY_OFFSET = 6;
/** Older than this many days and the whole file set is called "stale" (the app already says "can't tell" past 14). */
const STALE_AFTER_DAYS = 14;

const Counties = z.object({
  counties: z.record(z.string(), z.object({ pathogens: z.record(z.string(), z.object({ latest_week_start: z.string() }).passthrough()) }).passthrough()),
}).passthrough();
const Meta = z.object({
  asOf: z.string(), newestWeekStart: z.string(), generatedAt: z.string().optional(), snapshot: z.string().optional(),
  datasets: z.record(z.string(), z.object({ rows: z.number(), newest_date: z.string() }).passthrough()).optional(),
}).passthrough();

export interface Health {
  status: "ok" | "stale";
  /** Which data the app is serving right now: sample (made up), live, or snapshot (frozen copy). */
  mode: DataMode;
  today: string;
  /** Last day of the newest CDC week in the files. */
  asOf: string;
  ageDays: number;
  snapshot: string | null;
  generatedAt: string | null;
  /** Counties with at least one wastewater site, and how many county + virus series sit in each freshness group today. */
  countiesWithSite: number;
  freshness: Record<Freshness, number>;
  seriesTotal: number;
  rawDatasets: Record<string, { rows: number; newest_date: string }>;
}

/** Reads the level files for `mode` (snapshot = the frozen copy; sample and live both read the weekly files, which sample mode does not show)  and counts how fresh they are today. Counts only, no personal data. */
export function readHealth(today: string = todayIso(), mode: DataMode = dataMode()): Health {
  const dir = levelsDir(mode);
  const meta = Meta.parse(JSON.parse(fs.readFileSync(path.join(dir, "meta.json"), "utf8")));
  const counties = Counties.parse(JSON.parse(fs.readFileSync(path.join(dir, "counties.json"), "utf8"))).counties;
  const freshness: Record<Freshness, number> = { fresh: 0, a_little_old: 0, cant_tell: 0 };
  for (const county of Object.values(counties)) {
    for (const p of Object.values(county.pathogens)) {
      freshness[freshnessFromAge(diffDays(addDays(p.latest_week_start, WEEK_LAST_DAY_OFFSET), today))] += 1;
    }
  }
  const ageDays = diffDays(meta.asOf, today);
  const datasets = Object.fromEntries(Object.entries(meta.datasets ?? {}).map(([k, v]) => [k, { rows: v.rows, newest_date: v.newest_date }]));
  return {
    status: ageDays > STALE_AFTER_DAYS ? "stale" : "ok", mode, today, asOf: meta.asOf, ageDays,
    snapshot: meta.snapshot ?? null, generatedAt: meta.generatedAt ?? null,
    countiesWithSite: Object.keys(counties).length, freshness,
    seriesTotal: freshness.fresh + freshness.a_little_old + freshness.cant_tell, rawDatasets: datasets,
  };
}
