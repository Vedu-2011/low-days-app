import { z } from "zod";
import { addYears, diffDays, isRealISODate } from "./dates";

/** BUILD-SPEC 4.1. Strict: unknown fields are rejected. */
export const CycleSchema = z
  .object({
    drug_names: z.array(z.string().min(1)).min(1),
    infusion_date: z.string(),
    regimen_label: z.string().optional(),
    confidence: z.enum(["sure", "check"]).default("sure"),
    source: z.enum(["typed", "read"]).default("typed"),
    unmatched: z.array(z.string()).optional(),
  })
  .strict();
export type Cycle = z.infer<typeof CycleSchema>;
export type CycleInput = z.input<typeof CycleSchema>;

export const MAX_PAST_DAYS = 60;

export type DateProblem =
  | "bad_format" // not YYYY-MM-DD
  | "not_real_date" // 2026-02-30
  | "too_old" // more than 60 days before today (or more than a year back)
  | "too_far_ahead"; // more than 1 year ahead

export interface DateCheck {
  ok: boolean;
  problem?: DateProblem;
  /** Friendly sentence, safe to show in the app. */
  message?: string;
}

const MESSAGES: Record<DateProblem, string> = {
  bad_format: "I can't read that date. Please type it like 2026-12-15.",
  not_real_date: "That date is not on the calendar. Please check it.",
  too_old: "That date is too long ago. Please check the year.",
  too_far_ahead: "That date is more than a year away. Please check the year.",
};

/** Code (never the model) decides if a date is allowed: real, within +-1 year, not >60 days in the past. */
export function checkInfusionDate(value: unknown, today: string): DateCheck {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return fail("bad_format");
  if (!isRealISODate(value)) return fail("not_real_date");
  if (diffDays(value, today) > MAX_PAST_DAYS) return fail("too_old");
  if (diffDays(today, value) > diffDays(today, addYears(today, 1))) return fail("too_far_ahead");
  return { ok: true };
}

function fail(problem: DateProblem): DateCheck {
  return { ok: false, problem, message: MESSAGES[problem] };
}

export interface RejectedCycle {
  input: unknown;
  problem: DateProblem | "bad_shape";
  message: string;
}

export interface ValidatedCycles {
  cycles: Cycle[];
  rejected: RejectedCycle[];
}

/**
 * Validate, de-duplicate and sort. Two cycles on the same date merge into one
 * (drug lists joined, "check" wins over "sure"). Nothing is silently moved or invented.
 */
export function validateCycles(inputs: unknown[], today: string): ValidatedCycles {
  const rejected: RejectedCycle[] = [];
  const byDate = new Map<string, Cycle>();
  for (const raw of inputs) {
    const parsed = CycleSchema.safeParse(raw);
    if (!parsed.success) {
      rejected.push({ input: raw, problem: "bad_shape", message: "I could not read that row. Please check it." });
      continue;
    }
    const cycle = parsed.data;
    const check = checkInfusionDate(cycle.infusion_date, today);
    if (!check.ok) {
      rejected.push({ input: raw, problem: check.problem!, message: check.message! });
      continue;
    }
    const prev = byDate.get(cycle.infusion_date);
    byDate.set(cycle.infusion_date, prev ? mergeCycles(prev, cycle) : cycle);
  }
  const cycles = [...byDate.values()].sort((a, b) => (a.infusion_date < b.infusion_date ? -1 : 1));
  return { cycles, rejected };
}

function mergeCycles(a: Cycle, b: Cycle): Cycle {
  const drugs = [...new Set([...a.drug_names, ...b.drug_names])];
  const unmatched = [...new Set([...(a.unmatched ?? []), ...(b.unmatched ?? [])])];
  return {
    ...a,
    drug_names: drugs,
    confidence: a.confidence === "check" || b.confidence === "check" ? "check" : "sure",
    ...(unmatched.length ? { unmatched } : {}),
  };
}

/** Care-team low-day window typed by the person. Both days 0-60, first before last (planner rule). */
export const CareTeamWindowSchema = z
  .object({ from_day: z.number().int().min(0).max(60), to_day: z.number().int().min(0).max(60) })
  .strict()
  .refine((w) => w.from_day <= w.to_day, { message: "The first day must come before the last day" });
export type CareTeamWindow = z.infer<typeof CareTeamWindowSchema>;
