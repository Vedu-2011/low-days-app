import type { DayRisk, DayState } from "../schema";
import { weekStart } from "../dates";
import { isLowCountDay, runsWithin, type DayRun } from "./runs";

export interface Week { start: string; days: DayRisk[] }

export function groupWeeks(days: readonly DayRisk[]): Week[] {
  const out: Week[] = [];
  for (const d of days) {
    const ws = weekStart(d.date);
    const last = out[out.length - 1];
    if (last && last.start === ws) last.days.push(d); else out.push({ start: ws, days: [d] });
  }
  return out;
}

export interface MostCareful {
  /** "extra_care" when any of the days also has a High virus reading for its own week. */
  kind: DayState;
  /** The days inside the plan (each has its own page). */
  days: DayRisk[];
  /** The full runs, each with its real last day, even past the end of the plan. */
  runs: DayRun[];
}

/**
 * The days to take most care. EVERY low-count day is here, never a cut list: a short list reads as "the other days are not low".
 * With no low-count day: the days counts may come later (platinum), then cold care days.
 */
export function mostCarefulDays(days: readonly DayRisk[], ahead: readonly DayRisk[] = []): MostCareful | null {
  const pick = (kind: DayState, test: (d: DayRisk) => boolean): MostCareful | null => {
    const hit = days.filter(test);
    return hit.length ? { kind, days: hit, runs: runsWithin(days, ahead, test) } : null;
  };
  const low = pick("low", isLowCountDay);
  if (low) return { ...low, kind: low.days.some((d) => d.extraCare) ? "extra_care" : low.days.every((d) => d.windowSource === "care_team") ? "low_care_team" : "low" };
  return pick("later_possible", (d) => d.immune === "later_possible") ?? pick("cold", (d) => d.cold);
}

export const QUIET_RUN_MIN = 4;

export type DayChunk = { kind: "day"; day: DayRisk } | { kind: "quiet"; days: DayRisk[] };

/** Turns a long stretch of "Nothing marked" days into one row you can open, so the page is shorter. Today never hides. */
export function chunkQuiet(days: readonly DayRisk[], today: string): DayChunk[] {
  const out: DayChunk[] = [];
  let run: DayRisk[] = [];
  const flush = () => {
    if (run.length >= QUIET_RUN_MIN) out.push({ kind: "quiet", days: run });
    else run.forEach((day) => out.push({ kind: "day", day }));
    run = [];
  };
  for (const d of days) {
    if (d.state === "none" && d.date !== today) run.push(d);
    else { flush(); out.push({ kind: "day", day: d }); }
  }
  flush();
  return out;
}
