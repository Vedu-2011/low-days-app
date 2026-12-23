import { act } from "@/lib/i18n/actions";
import type { DayRun } from "./runs";
import { runRange } from "./runs";

export interface HelperText { id: "groceries" | "rides" | "stayAway"; label: string; body: string }
export interface HelperWeek { start: string; range: string; texts: HelperText[] }

/** Pre-written texts for each run of low-count days. Only the days go in: no name, no ZIP, no virus numbers. The person edits them before sending. */
export function helperWeeks(runs: readonly DayRun[]): HelperWeek[] {
  return runs.map((run) => {
    const range = runRange(run);
    return {
      start: run.start,
      range,
      texts: [
        { id: "groceries", label: act.helpers.groceries, body: act.helpers.groceriesBody(range) },
        { id: "rides", label: act.helpers.rides, body: act.helpers.ridesBody(range) },
        { id: "stayAway", label: act.helpers.stayAway, body: act.helpers.stayAwayBody(range) },
      ],
    };
  });
}

/** The same link style the share page uses (`sms:?&body=`): opens the person's own messages app with the words filled in. */
export function smsHref(body: string): string {
  return `sms:?&body=${encodeURIComponent(body)}`;
}
