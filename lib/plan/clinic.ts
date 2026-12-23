import type { LevelReading } from "../schema";
import { isHigh } from "../levels";
import { ui } from "../i18n/ui";
import { formatDay } from "../dates";

/** "week of Dec 6": the CDC week a reading covers (a public date, never a patient date). */
export function cdcWeekStamp(r: LevelReading): string {
  return `week of ${formatDay(r.week_start, { month: "short", day: "numeric" })}`;
}

const NAMES = { FluA: ui.clinic.flu, COVID: ui.clinic.covid, RSV: ui.clinic.rsv } as const;

/**
 * The one line for a nurse or pharmacist (rules/CLINIC-LINE.md). Only when a virus is High or Very High in a reading
 * that is not "can't tell". Never says "all clear". Never has a patient name, a count or a patient date.
 * `where` = the area words ("Alameda County, CA", or "the patient’s area" in a shared copy).
 * `when` = "at the last CDC report" for a fresh reading, "in the latest CDC report" for a little-old one,
 * each with the CDC week in brackets when `withWeek` is given (the plan page does; the shared copy does not, because a stored
 * share file may hold no month names at all). Never "this week": the data is the last report, not today.
 */
export function clinicLine(banner: readonly LevelReading[], where: string, withWeek: ((r: LevelReading) => string) | null = null): string | null {
  const usable = banner.filter((r) => isHigh(r.level) && r.freshness !== "cant_tell");
  if (usable.length === 0) return null;
  const allFresh = usable.every((r) => r.freshness === "fresh");
  const parts = usable.map((r) => `${NAMES[r.pathogen]} ${ui.clinic.is} ${r.level.toLowerCase()}`);
  const stamp = withWeek ? ` (${withWeek(usable[0]!)})` : "";
  const when = (allFresh ? ui.clinic.thisWeek : ui.clinic.latest) + stamp;
  const joined = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} ${ui.clinic.and} ${parts[parts.length - 1]}` : parts[0];
  return `${joined} ${ui.clinic.in} ${where} ${when}. ${ui.clinic.advice}`;
}

/** Area words for the line: the county when every high reading is county level, else just the state (never claims more than the data). */
export function areaWords(banner: readonly LevelReading[], county: string, state: string): string {
  const high = banner.filter((r) => isHigh(r.level) && r.freshness !== "cant_tell");
  return high.length > 0 && high.every((r) => r.scope === "county" && !r.fallbackFrom) ? `${county}, ${state}` : state;
}
