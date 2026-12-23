// Date helpers live in lib/rules/dates.ts (one copy). This file adds names the pages already use plus formatDay.
import { addDays, diffDays, isRealISODate, weekStartSunday, daysInRange } from "./rules/dates";

export { addDays, diffDays };
export const isRealIsoDate = isRealISODate;
export const weekStart = weekStartSunday;

export function dateRange(from: string, count: number): string[] {
  return daysInRange(from, addDays(from, count - 1));
}

export function formatDay(iso: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", month: "short", day: "numeric" }): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", { ...opts, timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
}
