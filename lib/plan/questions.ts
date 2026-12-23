import type { DayRisk } from "@/lib/schema";
import { act } from "@/lib/i18n/actions";
import type { PlanInput } from "./input";
import { extraCareRuns, isLowCountDay, lowCountRuns, runRange } from "./runs";

/** Questions to ask the care team, built from the plan. Questions only: never advice, never "do this". */
export function careTeamQuestions(days: readonly DayRisk[], input: Pick<PlanInput, "careTeamWindow" | "oxaliplatin">, ahead: readonly DayRisk[] = []): string[] {
  const q: string[] = [];
  const w = input.careTeamWindow;
  q.push(w ? act.questions.lowDaysHave(w.from_day, w.to_day) : act.questions.lowDays);

  const cis = days.some((d) => d.flags.includes("later_possible_cisplatin"));
  const carbo = days.some((d) => d.flags.includes("later_possible_carboplatin"));
  if (cis || carbo || days.some((d) => d.immune === "later_possible")) {
    q.push(cis && !carbo ? act.questions.platinum("cisplatin") : carbo && !cis ? act.questions.platinum("carboplatin") : act.questions.platinumGeneric);
  }

  if (input.oxaliplatin === "unsure") q.push(act.questions.cold);
  else if (input.oxaliplatin === "yes") q.push(act.questions.coldYes);

  // Every low-count day is named. When only some of them also have a High virus reading, those get a second question.
  const low = [...days, ...ahead].filter(isLowCountDay);
  const extra = extraCareRuns(days);
  if (low.some((d) => !d.extraCare)) q.push(act.questions.careDaysLow(lowCountRuns(days, ahead).map(runRange).join(", ")));
  if (extra.length) q.push(act.questions.careDays(extra.map(runRange).join(", ")));

  q.push(act.questions.ownVax, act.questions.householdVax, act.questions.override, act.questions.fever);
  return q;
}

/** Plain text for copy/paste: a title, numbered questions and the "not medical advice" line. */
export function questionsAsText(questions: readonly string[]): string {
  return [act.questions.heading, "", ...questions.map((s, i) => `${i + 1}. ${s}`), "", act.questions.note].join("\n");
}
