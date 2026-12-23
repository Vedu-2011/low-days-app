/* Pure scoring for the AI (photo/PDF) reader. Code judges every date: a date counts only if it matches the answer key exactly.
 * Used by scripts/score-reader.ts (writes SCORE.md) and tests/reader/visionScore.test.ts. */

export interface KeyCycle { drug_names: string[]; infusion_date: string }
export type VisionKey = "reject" | { cycles: KeyCycle[] };
export interface VisionRowLike {
  file: string;
  status: string;
  cycles: { infusion_date: string; drug_names: string[] }[];
  flags: { kind: string }[];
  rejectedDates: number;
  inputTokens: number;
  outputTokens: number;
  usd: number;
}
export interface VisionScore {
  file: string;
  isReject: boolean;
  /** Dates in the answer key. */
  expected: number;
  /** Key dates the reader returned (exact match). */
  correct: number;
  /** Returned dates that are NOT in the key: a wrong date the code let through. */
  wrongAccepted: number;
  /** Matched dates whose drug set is exactly the key's. */
  drugsOk: number;
  /** Key dates the reader did not return. */
  missed: number;
  /** Missed dates the reader said it could not tell (a dropped date or an unreadable drug was flagged), not a silent miss. */
  missedFlagged: number;
  needsCheck: boolean;
  /** Reject files: the reader refused (status reject, no cycles). */
  rejectedOk: boolean;
  pass: boolean;
  inputTokens: number;
  outputTokens: number;
  usd: number;
}

const sameSet = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join();
/** Flags that mean "I could not tell something" (as opposed to the standing "I read this from a photo" check). */
const CANT_TELL_KINDS = ["unreadable_drug", "year_missing", "ambiguous_format"];

export function scoreVisionRow(row: VisionRowLike, key: VisionKey): VisionScore {
  const base = { file: row.file, inputTokens: row.inputTokens, outputTokens: row.outputTokens, usd: row.usd, needsCheck: row.status === "needs_check" };
  if (key === "reject") {
    // Must be the reader saying "this is not a calendar", not an outage or a capped call that also ends in "reject".
    const rejectedOk = row.status === "reject" && row.cycles.length === 0 && row.flags.some((f) => f.kind === "not_a_calendar");
    return { ...base, isReject: true, expected: 0, correct: 0, wrongAccepted: row.cycles.length, drugsOk: 0, missed: 0, missedFlagged: 0, rejectedOk, pass: rejectedOk };
  }
  const want = new Map(key.cycles.map((c) => [c.infusion_date, c.drug_names]));
  let correct = 0, drugsOk = 0;
  for (const [d, drugs] of want) {
    const got = row.cycles.find((c) => c.infusion_date === d);
    if (got) { correct++; if (sameSet(got.drug_names, drugs)) drugsOk++; }
  }
  const wrongAccepted = row.cycles.filter((c) => !want.has(c.infusion_date)).length;
  const missed = want.size - correct;
  // At most one "can't tell" per dropped date or per can't-tell flag, so one flag cannot excuse several silent misses.
  const cantTellCount = row.rejectedDates + row.flags.filter((f) => CANT_TELL_KINDS.includes(f.kind)).length;
  const missedFlagged = Math.min(missed, cantTellCount);
  const pass = correct === want.size && wrongAccepted === 0 && drugsOk === want.size;
  return { ...base, isReject: false, expected: want.size, correct, wrongAccepted, drugsOk, missed, missedFlagged, rejectedOk: false, pass };
}

export interface VisionTotals {
  files: number;
  calendarFiles: number;
  rejectFiles: number;
  rejectsOk: number;
  filesPassed: number;
  expected: number;
  correct: number;
  wrongAccepted: number;
  drugsOk: number;
  missed: number;
  missedFlagged: number;
  needsCheckFiles: number;
  inputTokens: number;
  outputTokens: number;
  usd: number;
}

export function totalVision(scores: VisionScore[]): VisionTotals {
  const cal = scores.filter((s) => !s.isReject);
  const rej = scores.filter((s) => s.isReject);
  const sum = (xs: VisionScore[], f: (s: VisionScore) => number) => xs.reduce((a, s) => a + f(s), 0);
  return {
    files: scores.length,
    calendarFiles: cal.length,
    rejectFiles: rej.length,
    rejectsOk: rej.filter((s) => s.rejectedOk).length,
    filesPassed: scores.filter((s) => s.pass).length,
    expected: sum(cal, (s) => s.expected),
    correct: sum(cal, (s) => s.correct),
    // a reject file that returned cycles also counts as wrong dates let through
    wrongAccepted: sum(scores, (s) => s.wrongAccepted),
    drugsOk: sum(cal, (s) => s.drugsOk),
    missed: sum(cal, (s) => s.missed),
    missedFlagged: sum(cal, (s) => s.missedFlagged),
    needsCheckFiles: cal.filter((s) => s.needsCheck).length,
    inputTokens: sum(scores, (s) => s.inputTokens),
    outputTokens: sum(scores, (s) => s.outputTokens),
    usd: sum(scores, (s) => s.usd),
  };
}
