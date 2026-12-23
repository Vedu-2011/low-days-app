import { z } from "zod";
import { CareTeamWindowSchema, makeISO, validateCycles } from "./rulesApi";
import { findDates, monthDayOf } from "./dateFinder";
import { scanDrugs, GROWTH_SHOT_DRUGS } from "./drugScan";
import { cleanZip } from "./cleanZip";
import type { ReaderFlag, ReaderInput, ReaderResult } from "./types";

const ModelOut = z.object({
  is_chemo_calendar: z.boolean(),
  unsupported: z.enum(["radiation_only", "immunotherapy", "transplant", "child", "oral_only"]).nullable().optional(),
  cycles: z.array(z.object({
    drugs: z.array(z.string()),
    date_as_written: z.string().optional(),
    date_iso: z.string().nullable(),
    year_written: z.boolean().optional(),
  })).max(60),
  care_team_low_days: z.object({ from_day: z.number(), to_day: z.number() }).nullable().optional(),
  zip: z.string().nullable().optional(),
});

const UNSUPPORTED_MSG: Record<string, string> = {
  radiation_only: "Radiation is not built in yet. Ask your care team about your low days.",
  immunotherapy: "Low Days is not built for this kind of treatment yet. Ask your care team.",
  transplant: "Low Days is not built for stem cell transplant yet. Ask your care team.",
  child: "Low Days is not built for children yet. Please ask the care team.",
  oral_only: "Low Days is not built for pills only yet. Ask your care team about your low days.",
};

const base = (over: Partial<ReaderResult>): ReaderResult => ({
  status: "reject", cycles: [], flags: [], careTeamWindow: null, zip: null, feverNote: false,
  method: "model", rejectedDates: [], ...over,
});

/** Month+day pairs that really appear in the typed text, so a model date that is not there is thrown out. */
function datesInSource(text: string): Set<string> {
  const found = new Set<string>();
  const cands = findDates(text);
  for (const c of cands) {
    for (const order of ["MDY", "DMY"] as const) {
      const md = monthDayOf(c, order);
      if (md.valid) found.add(`${md.month}-${md.day}`);
    }
  }
  return found;
}

/**
 * Turns what the model said into a ReaderResult. The model never has the last word:
 * every date goes through code (real, in range, in the typed text, sorted, no duplicates).
 */
export function verifyModelOutput(raw: unknown, input: ReaderInput, today: string): ReaderResult {
  const parsed = ModelOut.safeParse(raw);
  if (!parsed.success) {
    return base({ flags: [{ kind: "ai_unavailable", detail: "I could not read that. Please type your dates.", severity: "check" }] });
  }
  const out = parsed.data;
  if (out.unsupported) {
    return base({ flags: [{ kind: "unsupported", detail: UNSUPPORTED_MSG[out.unsupported]!, severity: "check" }] });
  }
  if (!out.is_chemo_calendar || out.cycles.length === 0) {
    return base({ flags: [{ kind: "not_a_calendar", detail: "This doesn't look like a chemo calendar. Please type your treatment dates.", severity: "check" }] });
  }

  const flags: ReaderFlag[] = [];
  const rejectedDates: ReaderResult["rejectedDates"] = [];
  const inSource = input.kind === "text" ? datesInSource(input.text) : null;
  const rawCycles: unknown[] = [];
  const noYear: string[] = [];

  for (const c of out.cycles) {
    const written = c.date_as_written ?? c.date_iso ?? "";
    if (c.date_iso === null) { noYear.push(written); continue; }
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(c.date_iso);
    if (!m) { rejectedDates.push({ raw: c.date_iso, message: "I can't read that date. Please type it like 2026-12-15." }); continue; }
    const iso = makeISO(Number(m[1]), Number(m[2]), Number(m[3]));
    if (inSource && iso && !inSource.has(`${Number(m[2])}-${Number(m[3])}`)) {
      rejectedDates.push({ raw: c.date_iso, message: "That date is not in what you typed. Please check it." });
      continue;
    }
    const scan = scanDrugs(c.drugs.join(" "));
    const drugs = scan.drugs.filter((d) => !GROWTH_SHOT_DRUGS.has(d));
    if (drugs.length === 0) {
      flags.push({ kind: "unreadable_drug", detail: `I can't tell the drug for ${c.date_iso}. Please check.`, severity: "check", dates: [c.date_iso] });
      continue;
    }
    const unsure = input.kind === "image" || c.year_written === false || scan.guesses.length > 0 || scan.unclear.length > 0;
    rawCycles.push({
      drug_names: drugs, infusion_date: c.date_iso, confidence: unsure ? "check" : "sure",
      source: input.kind === "image" ? "read" : "typed",
      ...(scan.regimen ? { regimen_label: scan.regimen } : {}),
      ...(scan.unclear.length ? { unmatched: scan.unclear } : {}),
    });
  }

  const validated = validateCycles(rawCycles, today);
  for (const r of validated.rejected) {
    const iso = (r.input as { infusion_date?: string } | null)?.infusion_date ?? "";
    rejectedDates.push({ raw: iso, message: r.message });
  }
  if (rejectedDates.length) flags.push({ kind: "date_unsure", detail: "I left out some dates that look wrong. Please check them.", severity: "check", dates: rejectedDates.map((d) => d.raw) });
  if (noYear.length) flags.push({ kind: "year_missing", detail: "I can't tell the year for some dates. Please tell me the year.", severity: "check", dates: noYear });
  if (input.kind === "image") flags.push({ kind: "date_unsure", detail: "I read this from a photo. Please check every date before you save.", severity: "check" });

  const care = out.care_team_low_days ? CareTeamWindowSchema.safeParse(out.care_team_low_days) : null;
  if (care && !care.success) flags.push({ kind: "override_invalid", detail: "Low days must be between day 0 and day 60, first day before last. Please check the numbers.", severity: "check" });

  if (validated.cycles.length === 0) {
    return base({ flags: [{ kind: "not_a_calendar", detail: "I could not find a usable date. Please type your treatment dates.", severity: "check" }, ...flags], rejectedDates });
  }
  const needsCheck = flags.some((f) => f.severity === "check") || validated.cycles.some((c) => c.confidence === "check");
  return base({
    status: needsCheck ? "needs_check" : "ok", cycles: validated.cycles, flags, rejectedDates,
    careTeamWindow: care?.success ? care.data : null, zip: cleanZip(out.zip),
  });
}
