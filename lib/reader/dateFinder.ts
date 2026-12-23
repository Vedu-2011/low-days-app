import { makeISO } from "./vendor/dates";

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};
const MON = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

export type DateKind = "iso" | "name" | "numeric";

export interface DateCandidate {
  kind: DateKind;
  raw: string;
  start: number;
  end: number;
  year: number | null;
  /** name/iso: real month and day. numeric: first and second number as written. */
  a: number;
  b: number;
  /** Weekday word written just before the date (0 = Sunday), if any. */
  weekday: number | null;
  yearWasTwoDigits: boolean;
}

const toMonth = (s: string): number => MONTHS[s.slice(0, 3).toLowerCase()]!;
const fullYear = (s: string): number => (s.length === 2 ? 2000 + Number(s) : Number(s));

function weekdayBefore(text: string, index: number): number | null {
  const before = text.slice(Math.max(0, index - 14), index);
  const m = /\b(sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)[a-z]*\.?,?\s*$/i.exec(before);
  return m ? WEEKDAYS.indexOf(m[1]!.slice(0, 3).toLowerCase()) : null;
}

/** Words that, right before "<number> <Month>", mean the number is a cycle/week count, not a day. */
const COUNT_WORD = /(?:^|[^A-Za-z])(?:wk|week|cycle|round|rnd|day|dose|visit|c|d|no|num|number|#)\s*\.?\s*$/i;

/**
 * Finds every date written in the text (several formats). Pure string work: no model, no guessing.
 * Years may be missing (null); the caller decides what to do about that.
 */
export function findDates(text: string): DateCandidate[] {
  const found: DateCandidate[] = [];
  const add = (c: Omit<DateCandidate, "weekday" | "yearWasTwoDigits"> & { yearWasTwoDigits?: boolean }) =>
    found.push({ ...c, weekday: weekdayBefore(text, c.start), yearWasTwoDigits: c.yearWasTwoDigits ?? false });

  for (const m of text.matchAll(/(?<![\d])(\d{4})[-/](\d{2})[-/](\d{2})(?![\d])/g)) {
    add({ kind: "iso", raw: m[0], start: m.index!, end: m.index! + m[0].length, year: Number(m[1]), a: Number(m[2]), b: Number(m[3]) });
  }
  for (const m of text.matchAll(new RegExp(`\\b${MON}\\b\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?!\\d)(?:\\s*,?\\s*(\\d{4})(?!\\d))?`, "gi"))) {
    add({ kind: "name", raw: m[0], start: m.index!, end: m.index! + m[0].length, year: m[3] ? Number(m[3]) : null, a: toMonth(m[1]!), b: Number(m[2]) });
  }
  for (const m of text.matchAll(new RegExp(`(?<![\\d/])(\\d{1,2})-${MON}\\b-(\\d{4}|\\d{2})(?!\\d)`, "gi"))) {
    add({ kind: "name", raw: m[0], start: m.index!, end: m.index! + m[0].length, year: fullYear(m[3]!), a: toMonth(m[2]!), b: Number(m[1]), yearWasTwoDigits: m[3]!.length === 2 });
  }
  for (const m of text.matchAll(new RegExp(`(?<![\\d/-])(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MON}\\b\\.?(?:\\s*,?\\s*(\\d{4})(?!\\d))?`, "gi"))) {
    const before = text.slice(0, m.index!);
    const after = text.slice(m.index! + m[0].length);
    if (COUNT_WORD.test(before)) continue; // "wk 4 Nov 16": the 4 is a week number
    if (!m[3] && /^\s+\d{1,2}(?![\d:])/.test(after)) continue; // "4 Nov 16": month belongs to the number after it
    add({ kind: "name", raw: m[0], start: m.index!, end: m.index! + m[0].length, year: m[3] ? Number(m[3]) : null, a: toMonth(m[2]!), b: Number(m[1]) });
  }
  for (const m of text.matchAll(/(?<![\d/.])(\d{1,2})\s*([/.])\s*(\d{1,2})(?:\s*\2\s*(\d{4}|\d{2}))?(?![\d/])/g)) {
    if (m[2] === "." && !m[4]) continue; // 101.2 and 1.5 are numbers, not dates
    add({
      kind: "numeric", raw: m[0], start: m.index!, end: m.index! + m[0].length,
      year: m[4] ? fullYear(m[4]) : null, a: Number(m[1]), b: Number(m[3]), yearWasTwoDigits: m[4]?.length === 2,
    });
  }
  return dropOverlaps(found);
}

/** When two patterns hit the same characters keep the longer one (the one that caught the year). */
function dropOverlaps(all: DateCandidate[]): DateCandidate[] {
  const sorted = [...all].sort((x, y) => x.start - y.start || (y.end - y.start) - (x.end - x.start));
  const out: DateCandidate[] = [];
  for (const c of sorted) {
    const last = out[out.length - 1];
    if (last && c.start < last.end) {
      if (c.end - c.start > last.end - last.start) out[out.length - 1] = c;
      continue;
    }
    out.push(c);
  }
  return out;
}

export type NumericOrder = "MDY" | "DMY";

export interface OrderDecision {
  order: NumericOrder;
  /** True when nothing in the text proves the order for at least one date (both numbers are 12 or less). */
  ambiguous: boolean;
}

/** Day-first or month-first? One number above 12 proves it; otherwise month-first (US) and we say so. */
export function decideNumericOrder(cands: readonly DateCandidate[]): OrderDecision {
  const num = cands.filter((c) => c.kind === "numeric");
  const dmy = num.some((c) => c.a > 12 && c.b <= 12);
  const mdy = num.some((c) => c.b > 12 && c.a <= 12);
  if (dmy && !mdy) return { order: "DMY", ambiguous: false };
  if (mdy && !dmy) return { order: "MDY", ambiguous: false };
  const unclear = num.some((c) => c.a <= 12 && c.b <= 12 && c.a !== c.b);
  return { order: "MDY", ambiguous: unclear && !(dmy && mdy) };
}

export interface MonthDay { month: number; day: number; year: number | null; valid: boolean }

/** Month, day and (maybe) year of a candidate. A weekday written before it settles a day/month tie. */
export function monthDayOf(c: DateCandidate, order: NumericOrder): MonthDay {
  if (c.kind === "iso" || c.kind === "name") return { month: c.a, day: c.b, year: c.year, valid: validMD(c.a, c.b, c.year) };
  const mdy = { month: c.a, day: c.b };
  const dmy = { month: c.b, day: c.a };
  let pick = order === "MDY" ? mdy : dmy;
  if (c.weekday !== null && c.year !== null && c.a <= 12 && c.b <= 12 && c.a !== c.b) {
    const fitsMDY = weekdayOf(c.year, mdy.month, mdy.day) === c.weekday;
    const fitsDMY = weekdayOf(c.year, dmy.month, dmy.day) === c.weekday;
    if (fitsMDY !== fitsDMY) pick = fitsMDY ? mdy : dmy;
  }
  return { ...pick, year: c.year, valid: validMD(pick.month, pick.day, c.year) };
}

function validMD(month: number, day: number, year: number | null): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  return makeISO(year ?? 2028, month, day) !== null; // 2028 is a leap year: Feb 29 passes when no year is written
}

export function weekdayOf(y: number, m: number, d: number): number {
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}
