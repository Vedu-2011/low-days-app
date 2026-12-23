import rulesJson from "./data/rules.json";
import regimensJson from "./data/regimens.json";
import drugsJson from "./data/drugs.json";
import type { DrugEntry, Regimen, RiskRule } from "./types";

export const RULES = rulesJson as unknown as RiskRule[];
export const REGIMENS = regimensJson as unknown as Regimen[];
export const DRUGS = drugsJson as unknown as DrugEntry[];

const byId = new Map(RULES.map((r) => [r.id, r]));

export function getRule(id: string): RiskRule {
  const rule = byId.get(id);
  if (!rule) throw new Error(`Unknown rule id: ${id}`);
  return rule;
}

/** Rule ids the day logic depends on (BUILD-SPEC 4.2). */
export const RULE_IDS = {
  nadir: "nadir-cdc",
  nadirVaries: "nadir-varies",
  cisplatinLater: "platinum-later-cisplatin",
  carboplatinLater: "platinum-later-carboplatin",
  cold: "cold-window",
  careTeam: "override-care-team",
  fever: "fever-call",
  noDelay: "no-delay-treatment",
  virusWeekly: "virus-weekly",
} as const;

/** Day windows read from the cited rows, never typed twice in code. */
export function window(id: string): { start: number; end: number } {
  const r = getRule(id);
  if (r.start_day === null || r.end_day === null) throw new Error(`Rule ${id} has no day window`);
  return { start: r.start_day, end: r.end_day };
}

/** Rules that make a medical claim: each needs a source page, a short quote and a check date. */
export const POLICY_KINDS = new Set(["override", "privacy", "display", "limit"]);

export interface RuleProblem { id: string; problem: string }

export function auditRules(rules: RiskRule[] = RULES): RuleProblem[] {
  const out: RuleProblem[] = [];
  const seen = new Set<string>();
  for (const r of rules) {
    if (seen.has(r.id)) out.push({ id: r.id, problem: "duplicate id" });
    seen.add(r.id);
    if (!r.date_checked || !/^\d{4}-\d{2}-\d{2}$/.test(r.date_checked)) out.push({ id: r.id, problem: "missing date_checked" });
    if (POLICY_KINDS.has(r.kind) && !r.source_url) {
      if (!r.decision) out.push({ id: r.id, problem: "policy without a recorded decision" });
      continue;
    }
    if (!r.source_url || !/^https:\/\//.test(r.source_url)) out.push({ id: r.id, problem: "missing https source_url" });
    if (!r.quote) out.push({ id: r.id, problem: "missing quote" });
    else if (r.quote.trim().split(/\s+/).length > 15) out.push({ id: r.id, problem: "quote longer than 15 words" });
  }
  return out;
}
