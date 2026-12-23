import type { DayRisk, DayState } from "../rules";
import { ui } from "../i18n/ui";
import { diffDays } from "../dates";

/** A chemo day can also be a low-count day, or an extra-care day. It keeps its "Chemo day" label and says so. */
export function chemoAlso(day: DayRisk): "extra" | "low" | null {
  if (day.state !== "chemo") return null;
  if (day.extraCare) return "extra";
  return day.immune === "usual_low" ? "low" : null;
}

/** Label from the stored pieces: the state, plus the "also" mark on chemo days. The helper view has only these. */
export function labelOf(state: DayState, also: "extra" | "low" | null): string {
  if (state === "chemo" && also === "extra") return `${ui.state.chemo} · ${ui.state.extra_care}`;
  if (state === "chemo" && also === "low") return `${ui.state.chemo} · ${ui.state.low}`;
  return ui.state[state];
}

/** Plain text label for lists (print sheet): the state, plus the "also" mark on chemo days. */
export function dayLabel(day: DayRisk): string {
  return labelOf(day.state, chemoAlso(day));
}

/**
 * The "Day N" number for a day. On a low-count day it counts from the chemo whose low-count window covers the day, so with
 * overlapping cycles the number is never outside the window the page explains. Otherwise: days since the last chemo.
 */
export function shownDayIndex(day: DayRisk): number | null {
  return day.lowSince && !day.isChemoDay ? diffDays(day.lowSince, day.date) : day.dayIndex;
}
