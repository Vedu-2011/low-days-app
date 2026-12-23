import {
  CareTeamWindowSchema, checkInfusionDate, addDays, diffDays, makeISO, validateCycles, weekdayOfISO,
  type CareTeamWindow, type Cycle,
} from "./rulesApi";
import { decideNumericOrder, findDates, monthDayOf, type DateCandidate } from "./dateFinder";
import { scanDrugs, GROWTH_SHOT_DRUGS } from "./drugScan";
import { splitSegments } from "./segments";
import { cleanZip } from "./cleanZip";
import { MAX_TEXT_BYTES, type ReaderFlag, type ReaderResult } from "./types";

const EXCLUDE = /\b(skipp?ed|missed|cancell?ed|rest week|no dose|not an infusion|disconnect(?:ed)?|radiation|neulasta|pegfilgrastim|filgrastim|neupogen|zarxio|shots?|closed|temp(?:erature)?|fever|zip)\b/i;
const SKIP_WORDS = /\b(skipp?ed|missed|cancell?ed|rest week|no dose|not an infusion|disconnect(?:ed)?|closed)\b/i;
const GROWTH_WORDS = /\b(neulasta|pegfilgrastim|filgrastim|neupogen|zarxio|shots?)\b/i;
const CHILD = /\b(child|children|pediatric|paediatric)\b|\bage\s*[0-9]{1,2}\b/i;
const TRANSPLANT = /\btransplant\b|\bstem[- ]cell\b/i;
const IMMUNO = /\b(pembrolizumab|keytruda|nivolumab|opdivo|atezolizumab|tecentriq|durvalumab|imfinzi|ipilimumab|yervoy|immunotherapy)\b/i;
const OTHER_DRUGS = /\b(temozolomide|temodar|melphalan|busulfan|carmustine|bendamustine|azacitidine|lenalidomide|bortezomib|imatinib)\b/i;
const ORAL = /\b(pills?|tablets?|capsules?)\b/i;
const NOT_SURE = /\?\?|not sure/i;

const MSG = {
  notCalendar: "This doesn't look like a chemo calendar. Please type your treatment dates.",
  child: "Low Days is not built for children yet. Please ask the care team.",
  transplant: "Low Days is not built for stem cell transplant yet. Ask your care team.",
  immuno: "Low Days is not built for this kind of treatment yet. Ask your care team.",
  unknownDrug: "I don't know this drug yet. Ask your care team about your low days.",
  radiation: "This doesn't look like a chemo calendar. Radiation is not built in yet. Ask your care team.",
  growth: "You get a growth shot. It can change your low days. Ask your care team.",
  oral: "These look like pill start days, not infusions. Ask your care team about your low days.",
  radiationIgnored: "I left out the radiation days. Radiation is not built in yet.",
  fever: "A temperature of 100.4°F (38°C) or higher is an emergency. Call your care team now, even at night.",
  overrideOrder: "The first day must come before the last day. I am using the usual range (7 to 12) until you fix it.",
  overrideRange: "Low days must be between day 0 and day 60. Please check the numbers.",
};

const empty = (over: Partial<ReaderResult>): ReaderResult => ({
  status: "reject", cycles: [], flags: [], careTeamWindow: null, zip: null, feverNote: false,
  method: "text", rejectedDates: [], ...over,
});

const snippet = (s: string): string => (s.length > 70 ? `${s.slice(0, 67)}...` : s);

function rejectResult(kind: "not_a_calendar" | "unsupported", detail: string, base: Partial<ReaderResult> = {}): ReaderResult {
  return empty({ ...base, flags: [{ kind, detail, severity: "check" }, ...(base.flags ?? [])] });
}

/** The care-team window the person typed ("low days are day 5 to day 9"), checked by code. */
export function findCareTeamWindow(text: string): { window: CareTeamWindow | null; flag?: ReaderFlag } {
  const m = /\b(?:low|lowest)\s+days?\b[^0-9\n]{0,40}?(?:day\s*)?(\d{1,3})\s*(?:to|-|–|through|and)\s*(?:day\s*)?(\d{1,3})\b/i.exec(text);
  if (!m) return { window: null };
  const from = Number(m[1]), to = Number(m[2]);
  const parsed = CareTeamWindowSchema.safeParse({ from_day: from, to_day: to });
  if (parsed.success) return { window: parsed.data };
  const outOfRange = from > 60 || to > 60;
  return { window: null, flag: { kind: "override_invalid", detail: outOfRange ? MSG.overrideRange : MSG.overrideOrder, severity: "check" } };
}

export function findFever(text: string): boolean {
  if (/\bfever\b/i.test(text)) return true;
  for (const m of text.matchAll(/\btemp(?:erature)?\b\D{0,20}(\d{2,3}(?:\.\d)?)/gi)) {
    const v = Number(m[1]);
    if (v >= 100.4 || (v >= 38 && v < 45)) return true;
  }
  return false;
}

const MOVED = /->|→|=>|\b(?:pushed|moved|delayed|rescheduled|postponed|bumped)\s+(?:back\s+)?(?:to|until)\b/i;

/** "12/14 -> pushed to 12/21": the first date was the plan, only the last one is the real visit. */
function keepMovedDate(segment: string, cands: DateCandidate[]): DateCandidate[] {
  if (cands.length < 2) return cands;
  const last = cands[cands.length - 1]!;
  const between = segment.slice(cands[0]!.end, last.start);
  return MOVED.test(between) ? [last] : cands;
}

interface Placed { cand: DateCandidate; segIndex: number; month: number; day: number; year: number | null; inferred: boolean }

/** Years written only on some dates: copy forward (a lower month rolls to the next year) and backward from the first explicit year. */
function assignYears(placed: Placed[]): void {
  const firstExplicit = placed.findIndex((p) => p.year !== null);
  if (firstExplicit < 0) return;
  for (let i = firstExplicit - 1; i >= 0; i--) {
    const next = placed[i + 1]!;
    const p = placed[i]!;
    if (p.year !== null) continue;
    p.year = (p.month * 100 + p.day) > (next.month * 100 + next.day) ? next.year! - 1 : next.year!;
    p.inferred = true;
  }
  for (let i = firstExplicit + 1; i < placed.length; i++) {
    const prev = placed[i - 1]!;
    const p = placed[i]!;
    if (p.year !== null) continue;
    p.year = (p.month * 100 + p.day) < (prev.month * 100 + prev.day) ? prev.year! + 1 : prev.year!;
    p.inferred = true;
  }
}

/** No year anywhere: suggest years so the first date is not more than 60 days back, then count up. Always asked, never final. */
function suggestYears(placed: Placed[], today: string): void {
  const todayYear = Number(today.slice(0, 4));
  let year = todayYear;
  let prev = 0;
  placed.forEach((p, i) => {
    const key = p.month * 100 + p.day;
    if (i === 0) {
      const iso = makeISO(year, p.month, p.day);
      if (iso && diffDays(iso, today) > 60) year += 1;
    } else if (key < prev) year += 1;
    prev = key;
    p.year = year;
    p.inferred = true;
  });
}

function suggestYearFor(raw: { month: number; day: number }, today: string): string | undefined {
  const base = Number(today.slice(0, 4));
  for (const y of [base, base + 1, base - 1]) {
    const iso = makeISO(y, raw.month, raw.day);
    if (iso && checkInfusionDate(iso, today).ok) return iso;
  }
  return undefined;
}

/**
 * Deterministic reader for typed, pasted, CSV or markdown calendars. No AI, no network.
 * It is also the cross-check for the AI reader: code decides what a date is.
 */
export function parseScheduleText(text: string, today: string): ReaderResult {
  if (new TextEncoder().encode(text).length > MAX_TEXT_BYTES) {
    return rejectResult("not_a_calendar", "That is too much text. Please paste only your chemo dates.");
  }
  const segments = splitSegments(text);
  const flags: ReaderFlag[] = [];
  const zip = cleanZip(/\bzip(?:\s*code)?\s*[:=]?\s*([^\s,;]+)/i.exec(text)?.[1]);
  const feverNote = findFever(text);
  const care = findCareTeamWindow(text);
  if (care.flag) flags.push(care.flag);
  if (feverNote) flags.push({ kind: "fever_note", detail: MSG.fever, severity: "info" });

  const base = { zip, feverNote, careTeamWindow: care.window };
  const all = scanDrugs(text);
  const knownDrugs = all.drugs;

  // Not a calendar we can read.
  if (CHILD.test(text)) return rejectResult("unsupported", MSG.child, { ...base, flags });
  if (TRANSPLANT.test(text)) return rejectResult("unsupported", MSG.transplant, { ...base, flags });
  if (knownDrugs.length === 0) {
    if (IMMUNO.test(text)) return rejectResult("unsupported", MSG.immuno, { ...base, flags });
    if (OTHER_DRUGS.test(text)) return rejectResult("unsupported", MSG.unknownDrug, { ...base, flags });
    if (/\bradiation\b/i.test(text)) return rejectResult("unsupported", MSG.radiation, { ...base, flags });
    if (findDates(text).length >= 2) {
      return rejectResult("not_a_calendar", "I found dates but no drug name. Please type the drug names, or ask your care team.", { ...base, flags });
    }
    return rejectResult("not_a_calendar", MSG.notCalendar, { ...base, flags });
  }

  // Which pieces hold dates we may use, which are notes to leave out.
  const kept: { seg: string; cands: DateCandidate[]; index: number }[] = [];
  const skippedNotes: string[] = [];
  let growth = all.growthShot;
  let radiation = false;
  const headerDrugs = new Set<string>();
  const missingDate: string[] = [];
  segments.forEach((s, index) => {
    const excluded = EXCLUDE.test(s.text);
    if (excluded) {
      if (GROWTH_WORDS.test(s.text)) growth = true;
      if (/\bradiation\b/i.test(s.text)) radiation = true;
      if (SKIP_WORDS.test(s.text)) skippedNotes.push(snippet(s.text));
      return;
    }
    const cands = keepMovedDate(s.text, findDates(s.text));
    if (cands.length === 0) {
      scanDrugs(s.text).drugs.forEach((d) => headerDrugs.add(d));
      const cycleLine = /^\s*(?:cycle|round|rnd|#|c)\s*#?\s*(\d{1,2})\b/i.exec(s.text);
      if (cycleLine && !/\b(every|weeks?|x\s*\d)/i.test(s.text)) missingDate.push(cycleLine[1]!);
      return;
    }
    kept.push({ seg: s.text, cands, index });
  });

  const order = decideNumericOrder(kept.flatMap((k) => k.cands));
  const placed: Placed[] = [];
  const rejectedDates: ReaderResult["rejectedDates"] = [];
  const unreal: string[] = [];
  for (const k of kept) {
    for (const cand of k.cands) {
      const md = monthDayOf(cand, order.order);
      if (!md.valid) { unreal.push(cand.raw.trim()); continue; }
      placed.push({ cand, segIndex: k.index, month: md.month, day: md.day, year: md.year, inferred: false });
    }
  }
  for (const raw of unreal) {
    rejectedDates.push({ raw, message: "That date is not on the calendar. Please check it." });
  }

  const explicitYear = placed.some((p) => p.year !== null);
  if (placed.length > 0 && !explicitYear) {
    suggestYears(placed, today);
    flags.push({
      kind: "year_missing",
      detail: "I can't tell the year. Please tell me the year of your first date, and I will check the others.",
      severity: "check",
      dates: placed.map((p) => makeISO(p.year!, p.month, p.day)).filter((d): d is string => d !== null),
    });
  } else {
    assignYears(placed);
  }
  const inferredDates: string[] = [];
  const weekdayMismatch: string[] = [];

  // "(cis only on D1)": a drug that is given on some visit days only.
  const onlyOn = new Map<string, number>();
  for (const m of text.matchAll(/\b([A-Za-z]+)\s+only\s+on\s+D(\d+)\b/gi)) {
    const g = scanDrugs(m[1]!).drugs[0];
    if (g) onlyOn.set(g, Number(m[2]));
  }

  const rawCycles: unknown[] = [];
  const guessFlags = new Map<string, string>(all.guesses.map((g) => [g.written, g.generic]));
  const guessedGenerics = new Set(all.guesses.map((g) => g.generic));
  const unclearAll = all.unclear;
  let ambiguousUsed = false;
  for (const p of placed) {
    const iso = makeISO(p.year!, p.month, p.day);
    if (!iso) { rejectedDates.push({ raw: p.cand.raw.trim(), message: "That date is not on the calendar. Please check it." }); continue; }
    const seg = kept.find((k) => k.index === p.segIndex)!;
    const own = scanDrugs(seg.seg);
    let drugs = own.drugs.length ? own.drugs : headerDrugs.size ? [...headerDrugs] : knownDrugs;
    own.guesses.forEach((g) => guessFlags.set(g.written, g.generic));
    const visit = /\bC\d+D(\d+)\b/i.exec(seg.seg);
    if (visit) drugs = drugs.filter((d) => !(onlyOn.has(d) && onlyOn.get(d) !== Number(visit[1])));
    drugs = drugs.filter((d) => !GROWTH_SHOT_DRUGS.has(d));
    let confidence: "sure" | "check" = "sure";
    if (p.inferred && explicitYear) { confidence = "check"; inferredDates.push(iso); }
    if (p.inferred && !explicitYear) confidence = "check";
    if (p.cand.kind === "numeric" && order.ambiguous && p.cand.a <= 12 && p.cand.b <= 12 && p.cand.a !== p.cand.b && p.cand.weekday === null) {
      confidence = "check"; ambiguousUsed = true;
    }
    if (own.guesses.length || own.unclear.length || drugs.some((d) => guessedGenerics.has(d))) confidence = "check";
    if (p.cand.weekday !== null && weekdayOfISO(iso) !== p.cand.weekday) { confidence = "check"; weekdayMismatch.push(iso); }
    const unmatched = own.unclear.length ? own.unclear : undefined;
    rawCycles.push({
      drug_names: drugs.length ? drugs : knownDrugs.filter((d) => !GROWTH_SHOT_DRUGS.has(d)),
      infusion_date: iso, confidence, source: "typed",
      ...(own.regimen ? { regimen_label: own.regimen } : all.regimen ? { regimen_label: all.regimen } : {}),
      ...(unmatched ? { unmatched } : {}),
    });
  }

  const validated = validateCycles(rawCycles, today);
  for (const r of validated.rejected) {
    const input = r.input as { infusion_date?: string } | null;
    const iso = input?.infusion_date ?? "";
    const md = /^\d{4}-(\d{2})-(\d{2})$/.exec(iso);
    const suggestion = md && (r.problem === "too_old" || r.problem === "too_far_ahead")
      ? suggestYearFor({ month: Number(md[1]), day: Number(md[2]) }, today) : undefined;
    const ask = suggestion ? ` Did you mean ${suggestion}?` : "";
    rejectedDates.push({ raw: iso, message: `${r.message}${ask}`, ...(suggestion ? { suggestion } : {}) });
  }
  if (rejectedDates.length) {
    flags.push({ kind: "date_unsure", detail: "I left out some dates that look wrong. Please check them and add the right date.", severity: "check", dates: rejectedDates.map((d) => d.raw) });
  }

  if (inferredDates.length) {
    flags.push({ kind: "date_unsure", detail: "Some dates had no year. I used the year from the dates next to them. Please check.", severity: "check", dates: inferredDates });
  }
  if (weekdayMismatch.length) {
    flags.push({ kind: "date_unsure", detail: "The weekday you wrote does not match the date. Please check.", severity: "check", dates: weekdayMismatch });
  }
  if (ambiguousUsed) {
    flags.push({ kind: "ambiguous_format", detail: "I read dates like 03/04 as month first (March 4). Please check.", severity: "check" });
  } else if (order.order === "DMY" && placed.some((p) => p.cand.kind === "numeric")) {
    flags.push({ kind: "ambiguous_format", detail: "These dates are written day first (24/04 is April 24). I read them that way. Please check.", severity: "check" });
  }
  for (const [written, generic] of guessFlags) {
    flags.push({ kind: "unreadable_drug", detail: `Did you mean ${generic}? You wrote "${written}".`, severity: "check" });
  }
  for (const u of new Set([...unclearAll, ...validated.cycles.flatMap((c) => c.unmatched ?? [])])) {
    flags.push({ kind: "unreadable_drug", detail: `I can't tell what "${u}" is. Please check the drug name.`, severity: "check" });
  }
  if (NOT_SURE.test(text) && scanDrugs(text.split(/\r?\n/).filter((l) => NOT_SURE.test(l)).join(" ")).drugs.length) {
    flags.push({ kind: "unreadable_drug", detail: "You wrote that you are not sure about the drugs. Please confirm them.", severity: "check" });
  }
  if (missingDate.length) {
    flags.push({ kind: "date_unsure", detail: `I can't tell the date for cycle ${missingDate.join(" and ")}. Add it when you know.`, severity: "check" });
  }
  if (growth) flags.push({ kind: "growth_shot", detail: MSG.growth, severity: "info" });
  if (radiation) flags.push({ kind: "radiation_ignored", detail: MSG.radiationIgnored, severity: "info" });
  if (skippedNotes.length) flags.push({ kind: "skipped_ignored", detail: `I did not count these as infusions: ${skippedNotes.join(" / ")}`, severity: "info" });
  if (ORAL.test(text) && validated.cycles.length) flags.push({ kind: "oral_start_days", detail: MSG.oral, severity: "info" });

  if (validated.cycles.length === 0) {
    return empty({ ...base, flags: [{ kind: "not_a_calendar", detail: MSG.notCalendar, severity: "check" }, ...flags], rejectedDates });
  }
  const needsCheck = flags.some((f) => f.severity === "check") || validated.cycles.some((c) => c.confidence === "check");
  return empty({ ...base, status: needsCheck ? "needs_check" : "ok", cycles: validated.cycles, flags, rejectedDates });
}

export type { Cycle };
export { addDays };
