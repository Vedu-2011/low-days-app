import { addDays } from "@/lib/dates";
import { es } from "@/lib/i18n/es";
import { actEs } from "@/lib/i18n/actions-es";
import type { DayRun } from "./runs";
import type { ReminderContext, ReminderEvent } from "./reminders";
import { uiEs } from "@/app/es/_lib/strings";
import { drugNote } from "./drugNote";
import { daysInRun, highNow, highViruses, noReadingText } from "./virusWords";

/** "lun 21 dic – mié 23 dic" (one day: "lun 21 dic"). No commas, same as the English range. Date math in UTC so no time-zone drift. */
function dayEs(iso: string, year = false): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("es-US", { weekday: "short", month: "short", day: "numeric", ...(year ? { year: "numeric" as const } : {}), timeZone: "UTC" }).format(new Date(Date.UTC(y!, m! - 1, d!))).replace(/,/g, "");
}
export function runRangeEs(run: DayRun): string {
  return run.start === run.end ? dayEs(run.start, run.showYear) : `${dayEs(run.start, run.showYear)} – ${dayEs(run.end, run.showYear)}`;
}

export const weekEs = (iso: string, year = false) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("es-US", { month: "short", day: "numeric", ...(year ? { year: "numeric" as const } : {}), timeZone: "UTC" }).format(new Date(Date.UTC(y!, m! - 1, d!)));
};

/** Spanish twin of reminderDescription: what helps, the fever line and the always line (serious infections on ANY day). No ZIP, no county, no name. */
export function reminderDescriptionEs(run: DayRun, ctx: ReminderContext = { days: [], banner: [], doubt: null }): string {
  const mine = daysInRun(ctx.days, run);
  const extra = mine.filter((d) => d.extraCare);
  const allExtra = extra.length > 0 && extra.length === mine.length;
  return [
    actEs.remind.marked(runRangeEs(run)),
    es["always-line"],
    allExtra ? uiEs.virus.remindExtra(highNow(highViruses(extra), uiEs.virus)) : uiEs.virus.remindLow,
    noReadingText(mine, ctx.banner, uiEs.virus, { week: (iso) => weekEs(iso, run.showYear), level: uiEs.plan.levelWord }),
    ctx.doubt ? drugNote(ctx.doubt, uiEs.plan) : null,
    ctx.days.some((d) => d.immune === "later_possible") ? actEs.remind.platinum : null,
    `- ${es["xw-crowds"]}`,
    `- ${es["xw-hands"]}`,
    `- ${es["xw-air"]}`,
    `- ${es["xw-mask"]}`,
    `- ${es["xw-vax"]}`,
    `- ${es["xw-timing"]}`,
    es["act-no-delay"],
    `${es["fever-1"]} ${es["fever-2"]}`,
    actEs.remind.ask,
    actEs.remind.notAdvice,
  ].filter((line): line is string => line !== null).join("\n");
}

export function reminderEventsEs(runs: readonly DayRun[], sample: boolean, ctx?: ReminderContext): ReminderEvent[] {
  return runs.map((run) => ({
    start: run.start,
    endExclusive: addDays(run.end, 1),
    title: sample ? actEs.remind.sampleTitle : actEs.remind.eventTitle,
    description: reminderDescriptionEs(run, ctx),
  }));
}
