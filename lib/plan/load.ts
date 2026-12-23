import { buildDays, DEFAULT_HORIZON_DAYS, KNOWN_GENERICS, RULE_IDS, window } from "../rules";
import { diffDays } from "../dates";
import { parsePlanInput, toQuery, type PlanInput } from "./input";
import { groupWeeks } from "./summary";
import { newestPublished } from "./readings";
import { loadReadings } from "../data/readings";
import { todayIso } from "../config";
import { startErrorHref } from "./echo";
import { planDrugDoubt } from "./drugNote";

/**
 * How many days to work out, from today: the 3 weeks, or up to the last day any typed chemo date can mark, whichever is later.
 * A date can be a year away, and "no low-count days are marked for the dates you typed" must never come from stopping early.
 */
function daysToWorkOut(input: PlanInput, today: string): number {
  const longest = Math.max(...[RULE_IDS.nadir, RULE_IDS.cisplatinLater, RULE_IDS.carboplatinLater, RULE_IDS.cold].map((id) => window(id).end), input.careTeamWindow?.to_day ?? 0);
  return Math.max(DEFAULT_HORIZON_DAYS, ...input.cycles.map((c) => diffDays(today, c.infusion_date) + longest + 1));
}

type Params = Record<string, string | string[] | undefined>;

/** Everything a plan page needs, in one call. Errors come back as text, never as an exception. */
export function loadPlan(params: Params, opts: { validatedOn?: string } = {}) {
  const today = todayIso();
  // A shared plan was checked on the day it was made. Its dates may now be old, but the link still works for its 30 days.
  const parsed = parsePlanInput(params, opts.validatedOn ?? today);
  if (!parsed.ok) return { ok: false as const, error: parsed.error, today, startHref: startErrorHref("/start", parsed.error, params), esStartHref: startErrorHref("/es/start", parsed.error, params) };
  const input: PlanInput = parsed.input;
  const { readings, info } = loadReadings(input.county.fips, input.county.state, today, input.demo);
  // Drug words are only checked against the known list when the person typed some; no words = the usual 7 to 12 days, no note.
  const known = input.drugText.trim() ? KNOWN_GENERICS : null;
  const all = buildDays(input.cycles, readings, { today, oxaliplatin: input.oxaliplatin, careTeamWindow: input.careTeamWindow, horizonDays: daysToWorkOut(input, today) }, known);
  const days = all.slice(0, DEFAULT_HORIZON_DAYS);
  const ahead = all.slice(DEFAULT_HORIZON_DAYS);
  return { ok: true as const, today, input, days, ahead, doubt: planDrugDoubt(input, known), weeks: groupWeeks(days), info, banner: newestPublished(readings, today), query: toQuery(input) };
}
