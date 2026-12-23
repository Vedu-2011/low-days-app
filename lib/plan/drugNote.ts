import { drugDoubt, type DrugDoubt } from "../rules";
import type { PlanInput } from "./input";

/** Why the usual days may not fit this plan's drugs, or null. Null too when the care team gave the days: those need no note. */
export function planDrugDoubt(input: Pick<PlanInput, "cycles" | "careTeamWindow">, known: ReadonlySet<string> | null): DrugDoubt | null {
  if (input.careTeamWindow) return null;
  const all = input.cycles.map((c) => drugDoubt(c, known));
  const doubt = { unknown: all.some((d) => d.unknown), growth: all.some((d) => d.growth) };
  return doubt.unknown || doubt.growth ? doubt : null;
}

/** The note in plain words, English or Spanish (the caller passes the words). */
export function drugNote(doubt: DrugDoubt, words: { drugUnknown: string; drugGrowth: string; drugUsual: string }): string {
  return [doubt.unknown ? words.drugUnknown : "", doubt.growth ? words.drugGrowth : "", words.drugUsual].filter(Boolean).join(" ");
}
