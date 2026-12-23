import type { DayRisk, DayState } from "../schema";
import { chemoAlso } from "../plan/labels";
import { weekStart } from "../dates";

/**
 * What a helper sees, and the ONLY plan data that goes into a share link: a weekday and a mark for each day (nothing is kept on a server).
 * No ZIP, no county, no calendar dates, no names, no phone number, no photo.
 */
export interface SharedDay { weekday: number; state: DayState; also: "extra" | "low" | null }
export interface SharedWeek { days: SharedDay[] }
/** `more` = marked days exist after the ones shown (yes or no only, no date). */
export interface SharedPlan { weeks: SharedWeek[]; sample: boolean; clinicLine: string | null; more: boolean }

const DAYS_IN_WEEK = 7;

/** Sunday = 0 … Saturday = 6, read from the plan date and then thrown away. */
export function weekdayOf(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function makeSharedPlan(days: readonly DayRisk[], opts: { sample: boolean; clinicLine: string | null; more: boolean }): SharedPlan {
  const weeks: SharedWeek[] = [];
  let currentStart = "";
  for (const d of days) {
    const ws = weekStart(d.date);
    if (ws !== currentStart || weeks.length === 0) { weeks.push({ days: [] }); currentStart = ws; }
    weeks[weeks.length - 1]!.days.push({ weekday: weekdayOf(d.date), state: d.state, also: chemoAlso(d) });
  }
  return { weeks, sample: opts.sample, clinicLine: opts.clinicLine, more: opts.more };
}

export const STATES: readonly DayState[] = ["chemo", "extra_care", "low_care_team", "low", "later_possible", "cold", "virus_only", "cant_tell", "none"];

const MAX_CLINIC_LINE_CHARS = 400;
/** The clinic line is plain words made by clinicLine(). A link made by someone else must not carry web addresses or a huge text. */
function isPlainClinicLine(x: unknown): x is string {
  return typeof x === "string" && x.length <= MAX_CLINIC_LINE_CHARS && !/https?:|www\.|\/\//i.test(x);
}

/** A stored record is data from disk: check its shape before the helper page trusts it. */
export function isSharedPlan(x: unknown): x is SharedPlan {
  const p = x as SharedPlan | null;
  if (!p || typeof p !== "object" || !Array.isArray(p.weeks) || typeof p.sample !== "boolean" || typeof p.more !== "boolean") return false;
  if (p.clinicLine !== null && !isPlainClinicLine(p.clinicLine)) return false;
  return p.weeks.length > 0 && p.weeks.every((w) => Array.isArray(w?.days) && w.days.length > 0 && w.days.length <= DAYS_IN_WEEK
    && w.days.every((d) => Number.isInteger(d.weekday) && d.weekday >= 0 && d.weekday < DAYS_IN_WEEK && STATES.includes(d.state) && (d.also === null || d.also === "extra" || d.also === "low")));
}
