// Pure date helpers. All dates are ISO "YYYY-MM-DD" strings; math is done in UTC so DST never moves a day.
const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

/** True only for a real calendar date written exactly YYYY-MM-DD (rejects 2026-02-30, 12/15/2026, 2026-2-3). */
export function isRealISODate(s: unknown): s is string {
  if (typeof s !== "string") return false;
  const m = ISO_RE.exec(s);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

function toUTC(iso: string): number {
  if (!isRealISODate(iso)) throw new RangeError(`Not a real ISO date: ${String(iso)}`);
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  return Date.UTC(y, m - 1, d);
}

function fromUTC(ms: number): string {
  const dt = new Date(ms);
  const p = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${p(dt.getUTCFullYear(), 4)}-${p(dt.getUTCMonth() + 1)}-${p(dt.getUTCDate())}`;
}

export function addDays(iso: string, days: number): string {
  return fromUTC(toUTC(iso) + days * DAY_MS);
}

/** Whole days from a to b (b - a). Negative when b is earlier. */
export function diffDays(a: string, b: string): number {
  return Math.round((toUTC(b) - toUTC(a)) / DAY_MS);
}

/** Sunday of the week that holds this date (weeks run Sunday to Saturday). */
export function weekStartSunday(iso: string): string {
  const dow = new Date(toUTC(iso)).getUTCDay(); // 0 = Sunday
  return addDays(iso, -dow);
}

export function addYears(iso: string, years: number): string {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  const target = new Date(Date.UTC(y + years, m - 1, d));
  // Feb 29 -> Feb 28 on non-leap years instead of rolling into March.
  if (target.getUTCMonth() !== m - 1) return fromUTC(Date.UTC(y + years, m, 0));
  return fromUTC(target.getTime());
}

export function makeISO(y: number, m: number, d: number): string | null {
  const p = (n: number, w = 2) => String(n).padStart(w, "0");
  const s = `${p(y, 4)}-${p(m)}-${p(d)}`;
  return isRealISODate(s) ? s : null;
}

export function daysInRange(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; diffDays(d, to) >= 0; d = addDays(d, 1)) out.push(d);
  return out;
}
