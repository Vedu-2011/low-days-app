import type { DayRisk, LevelReading } from "../schema";
import { isHigh, PATHOGENS, type Pathogen } from "../levels";
import type { DayRun } from "./runs";

/** The words this file needs, in one language (`ui.virus` and `uiEs.virus`). */
export interface VirusWords {
  flu: string; covid: string; rsv: string; and: string;
  /** Start-of-sentence names. */
  Flu: string; Covid: string; Rsv: string;
  one: (virus: string) => string;
  many: (viruses: string) => string;
  dayExtra: (highNow: string) => string;
  runExtra: (range: string, highNow: string) => string;
  remindExtra: (highNow: string) => string;
  remindLow: string;
  dated: (virus: string, level: string, week: string) => string;
  datedState: (virus: string, level: string, week: string) => string;
  noReading: string;
  someNoReading: string;
  tooOld: (week: string, high: string | null) => string;
}
/** How to write a CDC week's date and a CDC level in the same language. */
export interface VirusFormat { week: (iso: string) => string; level: (level: string) => string }

const usableHigh = (r: LevelReading) => isHigh(r.level) && r.freshness !== "cant_tell";

/** A reading over 14 days old says "can't tell". Its level is only named when it was High: an old "lower" would sound like good news. The week carries its year. */
export function tooOldText(r: LevelReading, w: VirusWords, f: VirusFormat): string | null {
  if (r.freshness !== "cant_tell") return null;
  return w.tooOld(`${f.week(r.week_start)}, ${r.week_start.slice(0, 4)}`, isHigh(r.level) ? f.level(r.level) : null);
}

/** The end date of the newest reading that can still be used, or null. */
export function newestUsable(banner: readonly LevelReading[]): string | null {
  return banner.filter((r) => r.freshness !== "cant_tell").map((r) => r.asOf).sort().pop() ?? null;
}

/** The viruses that are really High or Very High in these days' own weeks. */
export function highViruses(days: readonly DayRisk[]): Pathogen[] {
  return PATHOGENS.filter((p) => days.some((d) => { const r = d.virus[p]; return r !== undefined && usableHigh(r); }));
}

/** "flu is", "COVID and RSV are", "flu, COVID and RSV are". */
export function highNow(viruses: readonly Pathogen[], w: VirusWords): string {
  const names = viruses.map((p) => ({ FluA: w.flu, COVID: w.covid, RSV: w.rsv })[p]);
  return names.length > 1 ? w.many(`${names.slice(0, -1).join(", ")} ${w.and} ${names[names.length - 1]}`) : w.one(names[0] ?? "");
}

/** The "Extra care day" line for one day, naming the virus that is really High. */
export function dayExtraText(day: DayRisk, w: VirusWords): string {
  return w.dayExtra(highNow(highViruses([day]), w));
}

export function daysInRun(days: readonly DayRisk[], run: DayRun): DayRisk[] {
  return days.filter((d) => d.date >= run.start && d.date <= run.end);
}

/**
 * The newest High or Very High readings, each with its own CDC week ("Flu was Very High in the CDC week of Dec 6.").
 * Moderate and lower are left out on purpose: next to days with no reading they could sound like good news.
 */
export function newestHighLines(banner: readonly LevelReading[], w: VirusWords, f: VirusFormat): string[] {
  const names = { FluA: w.Flu, COVID: w.Covid, RSV: w.Rsv } as const;
  return banner.filter(usableHigh).map((r) => (r.scope === "state" || r.fallbackFrom ? w.datedState : w.dated)(names[r.pathogen], f.level(r.level), f.week(r.week_start)));
}

/** For days whose week has no CDC reading yet: the newest High readings by date, then "I can't tell". Null when every day has a reading. */
export function noReadingText(days: readonly DayRisk[], banner: readonly LevelReading[], w: VirusWords, f: VirusFormat): string | null {
  const without = days.filter((d) => Object.keys(d.virus).length === 0).length;
  if (without === 0) return null;
  return [...newestHighLines(banner, w, f), without === days.length ? w.noReading : w.someNoReading].join(" ");
}
