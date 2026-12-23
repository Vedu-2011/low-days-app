import { addDays } from "@/lib/dates";
import { en } from "@/lib/i18n/en";
import { act } from "@/lib/i18n/actions";
import { ui } from "@/lib/i18n/ui";
import { formatDay } from "@/lib/dates";
import type { DayRisk, LevelReading } from "@/lib/schema";
import type { DrugDoubt } from "@/lib/rules";
import type { DayRun } from "./runs";
import { runRange } from "./runs";
import { drugNote } from "./drugNote";
import { daysInRun, highNow, highViruses, noReadingText } from "./virusWords";

/** One calendar event: an all-day block that covers a whole run of low-count days. `endExclusive` is the day AFTER the last day (calendar rule). */
export interface ReminderEvent { start: string; endExclusive: string; title: string; description: string }

/** What the plan knows about the run's days. `days` = the plan's days and the days after it, so a run past the end is covered. */
export interface ReminderContext { days: readonly DayRisk[]; banner: readonly LevelReading[]; doubt: DrugDoubt | null }
const NO_CONTEXT: ReminderContext = { days: [], banner: [], doubt: null };

export const weekEn = (iso: string) => formatDay(iso, { month: "short", day: "numeric" });
/** For an event months away: it will be read long after the reading, so the CDC week keeps its year. */
const weekEnYear = (iso: string) => formatDay(iso, { month: "short", day: "numeric", year: "numeric" });

/**
 * What the event says: the days, what helps, and the fever line. Works with no virus reading at all; the newest High reading is a
 * dated line, never a promise about these days. No ZIP, no county, no name, no chemo date.
 */
export function reminderDescription(run: DayRun, ctx: ReminderContext = NO_CONTEXT): string {
  const mine = daysInRun(ctx.days, run);
  const extra = mine.filter((d) => d.extraCare);
  // Only when EVERY day of the run is an extra care day may the text say the virus is high on "these days".
  const allExtra = extra.length > 0 && extra.length === mine.length;
  return [
    act.remind.marked(runRange(run)),
    en["always-line"],
    allExtra ? ui.virus.remindExtra(highNow(highViruses(extra), ui.virus)) : ui.virus.remindLow,
    noReadingText(mine, ctx.banner, ui.virus, { week: run.showYear ? weekEnYear : weekEn, level: ui.plan.levelWord }),
    ctx.doubt ? drugNote(ctx.doubt, ui.plan) : null,
    ctx.days.some((d) => d.immune === "later_possible") ? act.remind.platinum : null,
    `- ${en["xw-crowds"]}`,
    `- ${en["xw-hands"]}`,
    `- ${en["xw-air"]}`,
    `- ${en["xw-mask"]}`,
    `- ${en["xw-vax"]}`,
    `- ${en["xw-timing"]}`,
    en["act-no-delay"],
    `${en["fever-1"]} ${en["fever-2"]}`,
    act.remind.ask,
    act.remind.notAdvice,
  ].filter((line): line is string => line !== null).join("\n");
}

export function reminderEvents(runs: readonly DayRun[], sample: boolean, ctx: ReminderContext = NO_CONTEXT): ReminderEvent[] {
  return runs.map((run) => ({
    start: run.start,
    endExclusive: addDays(run.end, 1),
    title: sample ? act.remind.sampleTitle : act.remind.eventTitle,
    description: reminderDescription(run, ctx),
  }));
}

const compact = (iso: string) => iso.replaceAll("-", "");

/** RFC 5545 text escaping: backslash, semicolon, comma and line breaks. */
export function icsEscape(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

const enc = new TextEncoder();
/** Lines may be at most 75 bytes (RFC 5545). Fold by bytes without cutting a character in half; continuation lines start with one space. */
export function foldLine(line: string): string {
  if (enc.encode(line).length <= 75) return line;
  const out: string[] = [];
  let cur = "";
  let bytes = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    const limit = out.length === 0 ? 75 : 74; // later lines lose one byte to the leading space
    if (bytes + n > limit) { out.push(cur); cur = ""; bytes = 0; }
    cur += ch; bytes += n;
  }
  out.push(cur);
  return out.join("\r\n ");
}

function stamp(now: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${now.getUTCFullYear()}${p(now.getUTCMonth() + 1)}${p(now.getUTCDate())}T${p(now.getUTCHours())}${p(now.getUTCMinutes())}${p(now.getUTCSeconds())}Z`;
}

/**
 * Builds the .ics text in the browser. All-day events (no time zone to get wrong). The alarm fires at 9 AM the day before:
 * an all-day event starts at midnight, so "15 hours before" is 9 AM the day before.
 */
export function buildIcs(events: readonly ReminderEvent[], now: Date): string {
  const lines: string[] = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Low Days//Low-count day reminders//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  for (const e of events) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:lowdays-${compact(e.start)}@low-days`,
      `DTSTAMP:${stamp(now)}`,
      `DTSTART;VALUE=DATE:${compact(e.start)}`,
      `DTEND;VALUE=DATE:${compact(e.endExclusive)}`,
      `SUMMARY:${icsEscape(e.title)}`,
      `DESCRIPTION:${icsEscape(e.description)}`,
      "TRANSP:TRANSPARENT",
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${icsEscape(act.remind.alarm)}`,
      "TRIGGER:-PT15H",
      "END:VALARM",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(foldLine).join("\r\n") + "\r\n";
}

/** A Google Calendar "add event" link for one event. Google gets the days only when the person presses it. */
export function googleCalendarUrl(e: ReminderEvent): string {
  const q = new URLSearchParams({ action: "TEMPLATE", text: e.title, dates: `${compact(e.start)}/${compact(e.endExclusive)}`, details: e.description });
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}
