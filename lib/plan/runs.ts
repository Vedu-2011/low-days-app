import type { DayRisk } from "@/lib/schema";
import { addDays, diffDays, formatDay } from "@/lib/dates";

/** A stretch of days in a row (inclusive dates). `showYear` = it is months away, so its dates are written with the year. */
export interface DayRun { start: string; end: string; showYear?: true }

const SHOW_YEAR_AFTER_DAYS = 180;
/** Dec 27 of NEXT year must not read like next week (a mistyped year does this). `days` starts today. */
function withYear(runs: DayRun[], days: readonly DayRisk[]): DayRun[] {
  const today = days[0]?.date;
  return runs.map((r) => (today && diffDays(today, r.start) > SHOW_YEAR_AFTER_DAYS ? { ...r, showYear: true } : r));
}

/** Dates in order → runs of days in a row. Nothing is ever dropped or cut. */
export function dateRuns(dates: readonly string[]): DayRun[] {
  const runs: DayRun[] = [];
  for (const date of dates) {
    const last = runs[runs.length - 1];
    if (last && addDays(last.end, 1) === date) last.end = date;
    else runs.push({ start: date, end: date });
  }
  return runs;
}

/** Every low-count day: usual or from the care team, with or without a High virus, and also when it is a chemo day. */
export const isLowCountDay = (d: DayRisk): boolean => d.immune === "usual_low";

/**
 * The runs of days that pass `test` and START inside the plan. `ahead` = the days right after the plan's last day: a run that
 * crosses the end of the plan keeps its real last day, so no list or reminder ends early.
 */
export function runsWithin(days: readonly DayRisk[], ahead: readonly DayRisk[], test: (d: DayRisk) => boolean): DayRun[] {
  const lastDay = days[days.length - 1]?.date ?? "";
  return dateRuns([...days, ...ahead].filter(test).map((d) => d.date)).filter((r) => r.start <= lastDay);
}

/** EVERY run of low-count days the app knows, also after the 3 weeks. Reminders, helper texts and questions are made from these: they need no virus reading. */
export function lowCountRuns(days: readonly DayRisk[], ahead: readonly DayRisk[] = []): DayRun[] {
  return withYear(dateRuns([...days, ...ahead].filter(isLowCountDay).map((d) => d.date)), days);
}

/** Low-count runs that start after the plan's last day. The plan says them in words: they have no row on the page. */
export function lowRunsAfter(days: readonly DayRisk[], ahead: readonly DayRisk[]): DayRun[] {
  const lastDay = days[days.length - 1]?.date ?? "";
  return lowCountRuns(days, ahead).filter((r) => r.start > lastDay);
}

/** Days counts may come later than usual (cisplatin, carboplatin). */
export function laterRuns(days: readonly DayRisk[], ahead: readonly DayRisk[]): DayRun[] {
  return withYear(dateRuns([...days, ...ahead].filter((d) => d.immune === "later_possible").map((d) => d.date)), days);
}

/** The plan's days, plus the rest of a low or "may come later" stretch that crosses its last day. Print sheet and shared view use this, so neither ends a stretch early. */
export function daysWithTail(days: readonly DayRisk[], ahead: readonly DayRisk[]): DayRisk[] {
  const marked = (d: DayRisk | undefined) => d?.immune === "usual_low" || d?.immune === "later_possible";
  if (!marked(days[days.length - 1])) return [...days];
  const stop = ahead.findIndex((d) => !marked(d));
  return [...days, ...(stop === -1 ? ahead : ahead.slice(0, stop))];
}

/** True when low or "may come later" days exist after the days a shared view shows. The link carries only this yes or no, never a date. */
export function moreAfterTail(days: readonly DayRisk[], ahead: readonly DayRisk[]): boolean {
  const shown = daysWithTail(days, ahead).length - days.length;
  return ahead.slice(shown).some((d) => d.immune === "usual_low" || d.immune === "later_possible");
}

/** Days marked "Extra care" (low counts AND a High virus reading for that same week). A chemo day that carries the mark counts too. */
export function extraCareRuns(days: readonly DayRisk[]): DayRun[] {
  return runsWithin(days, [], (d) => d.state === "extra_care" || d.extraCare);
}

/** "Mon Dec 21 – Wed Dec 23" (or one day: "Mon Dec 21"; months away: "Mon Dec 27 2027 – Sat Jan 1 2028"). No commas, so it reads well in a text message. */
export function runRange(run: DayRun): string {
  const name = (iso: string) => formatDay(iso, { weekday: "short", month: "short", day: "numeric", ...(run.showYear ? { year: "numeric" as const } : {}) }).replace(/,/g, "");
  return run.start === run.end ? name(run.start) : `${name(run.start)} – ${name(run.end)}`;
}
