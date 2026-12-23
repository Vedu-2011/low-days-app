import { addDays } from "./dates";

export type DataMode = "sample" | "live" | "snapshot";
/**
 * LD_DATA=sample|live|snapshot. Anything else (or unset) = sample, the safe default.
 * snapshot = real CDC levels, but from the frozen copy in public-data/snapshot/levels (for the demo video; never changes).
 */
export function dataMode(): DataMode {
  const v = process.env.LD_DATA;
  return v === "live" || v === "snapshot" ? v : "sample";
}

/** Today in Pacific time as YYYY-MM-DD. LD_TODAY overrides it (tests, demos). */
export function todayIso(): string {
  const fixed = process.env.LD_TODAY;
  if (fixed && /^\d{4}-\d{2}-\d{2}$/.test(fixed)) return fixed;
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  return parts; // en-CA gives YYYY-MM-DD
}

export { addDays };
