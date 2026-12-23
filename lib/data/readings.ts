import type { LevelReading } from "../schema";
import { addDays, weekStart } from "../dates";
import { PATHOGENS, type Level, type Pathogen } from "../levels";
import { toReading } from "../plan/readings";
import { dataMode, type DataMode } from "../config";
import { loadCountySeries, loadMeta, loadStateSeries, type SeriesRows, type StateFallbackTest } from "./levelFiles";

export interface DataInfo {
  mode: "sample" | "live";
  sample: boolean;
  note: string;
  /** Last day of the newest CDC week in the files ("as of"), or null. */
  asOf: string | null;
  /** How good the state-level fallback was in the data lane's test (CDC wastewater, county hidden then guessed from the state). */
  stateFallbackTest: StateFallbackTest | null;
  /** True when this ZIP's county has no wastewater site at all. */
  noCountySite: boolean;
}
export interface LoadedReadings { readings: LevelReading[]; info: DataInfo }

const SAMPLE_LEVELS: Record<Pathogen, Level> = { FluA: "High", COVID: "Moderate", RSV: "Low" };

/**
 * Made-up readings for the demo (marked SAMPLE everywhere). They follow the real rule: only the last finished
 * CDC week has a reading. A week that is not over yet, or has not happened, has none, so the demo never shows more than a real plan can.
 */
function sampleReadings(countyFips: string, today: string): LoadedReadings {
  const first = addDays(weekStart(today), -7);
  const readings = PATHOGENS.map((p) => toReading({ week_start: first, pathogen: p, level: SAMPLE_LEVELS[p], n_sites: 2 }, "county", countyFips, today));
  return { readings, info: { mode: "sample", sample: true, note: "SAMPLE data: made-up virus levels for the demo.", asOf: addDays(first, 6), stateFallbackTest: null, noCountySite: false } };
}

function fromSeries(series: SeriesRows, scope: "county" | "state", id: string, today: string, fallbackFrom?: "county"): LevelReading[] {
  return PATHOGENS.flatMap((p) => (series[p] ?? []).map((r) => toReading({ week_start: r.week_start, pathogen: p, level: r.level, n_sites: r.n_sites }, scope, id, today, fallbackFrom)));
}

/**
 * County readings first. For any virus the county has no row for at all, the state's median is used and every such row
 * carries fallbackFrom="county" so the page says "state level". A state the data lane marked "can't tell" adds nothing.
 */
function liveReadings(countyFips: string, stateCode: string, today: string): LoadedReadings {
  const meta = loadMeta();
  const countySeries = loadCountySeries(stateCode, countyFips);
  const stateSeries = loadStateSeries(stateCode);
  const readings: LevelReading[] = countySeries ? fromSeries(countySeries, "county", countyFips, today) : [];
  if (stateSeries) {
    const have = new Set(readings.map((r) => r.pathogen));
    const missing: SeriesRows = Object.fromEntries(Object.entries(stateSeries).filter(([p]) => !have.has(p as Pathogen)));
    readings.push(...fromSeries(missing, "state", stateCode, today, "county"));
  }
  return {
    readings,
    info: {
      mode: "live", sample: false, note: "CDC National Wastewater Surveillance System (data.cdc.gov), computed by Low Days with CDC's method.",
      asOf: meta.asOf, stateFallbackTest: meta.stateFallbackTest, noCountySite: !countySeries,
    },
  };
}

/** Readings for one county (and its state, for the fallback). `forceSample` = ?demo; LD_DATA=sample does the same. */
export function loadReadings(countyFips: string, stateCode: string, today: string, forceSample = false, mode: DataMode = dataMode()): LoadedReadings {
  return forceSample || mode === "sample" ? sampleReadings(countyFips, today) : liveReadings(countyFips, stateCode, today);
}
