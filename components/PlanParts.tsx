import Link from "next/link";
import type { DayRisk, LevelReading } from "@/lib/schema";
import type { DataInfo } from "@/lib/data/readings";
import { isHigh } from "@/lib/levels";
import type { Week } from "@/lib/plan/summary";
import { mostCarefulDays, chunkQuiet } from "@/lib/plan/summary";
import { drugNote } from "@/lib/plan/drugNote";
import type { DrugDoubt } from "@/lib/rules";
import { extraCareRuns, isLowCountDay, laterRuns, lowRunsAfter, runRange } from "@/lib/plan/runs";
import { weekEn } from "@/lib/plan/reminders";
import { highNow, highViruses, newestUsable, noReadingText, tooOldText, type VirusFormat } from "@/lib/plan/virusWords";
import { formatDay, addDays } from "@/lib/dates";
import { ui } from "@/lib/i18n/ui";
import { en } from "@/lib/i18n/en";
import { ShieldAlert, ShieldHalf, Snowflake, Wind, CircleQuestionMark } from "./Icons";
import { ActionCards } from "./Actions";
import { DayRow } from "./DayRow";

const FORMAT: VirusFormat = { week: weekEn, level: ui.plan.levelWord };
const VIRUS_NAMES = { FluA: ui.plan.flu, COVID: ui.plan.covid, RSV: ui.plan.rsv } as const;

/** On the plan, every day page and the print sheet when the usual days may not fit the drugs the person typed. */
export function DrugNote({ doubt }: { doubt: DrugDoubt | null }) {
  return doubt ? <p data-testid="drug-note"><b>{drugNote(doubt, ui.plan)}</b></p> : null;
}

/**
 * Once per page: the newest CDC week that has been published, per virus. "So far", never a forecast.
 * Days after that week have no reading and say so; nothing is carried forward onto them.
 */
export function VirusBanner({ banner, info }: { banner: readonly LevelReading[]; info: DataInfo }) {
  const items = (Object.keys(VIRUS_NAMES) as (keyof typeof VIRUS_NAMES)[]).map((p) => ({ p, r: banner.find((x) => x.pathogen === p) }));
  const shortDate = (iso: string) => formatDay(iso, { month: "short", day: "numeric" });
  const fell = banner.some((r) => r.fallbackFrom);
  const stale = banner.some((r) => r.freshness === "a_little_old");
  const newest = newestUsable(banner);
  const cantTell = banner.length > 0 && newest === null;
  return (
    <section aria-labelledby="vb">
      <h2 id="vb" style={{ fontSize: "1.25rem", margin: "8px 0" }}>{ui.plan.bannerTitle}</h2>
      <ul className="chips" aria-label={ui.plan.bannerTitle}>
        {items.map(({ p, r }) => r ? (
          <li key={p} className={`chip ${isHigh(r.level) && r.freshness !== "cant_tell" ? "c-virus" : "c-unk"}`}>
            <Wind className="ico sm" aria-hidden="true" />{VIRUS_NAMES[p]}: {tooOldText(r, ui.virus, FORMAT) ? `${ui.state.cant_tell} · ${tooOldText(r, ui.virus, FORMAT)}` : `${ui.plan.levelWord(r.level)} · ${ui.plan.cdcWeekOf(shortDate(r.week_start))}`}
            {r.fallbackFrom ? ` · ${ui.plan.stateLevel}` : ""}{info.sample ? " · SAMPLE" : ""}
          </li>
        ) : (
          <li key={p} className="chip c-unk"><CircleQuestionMark className="ico sm" aria-hidden="true" />{VIRUS_NAMES[p]}: {ui.state.cant_tell}</li>
        ))}
      </ul>
      {banner.length === 0 ? <p>{en["day-cant-tell"]} {ui.plan.noReadingYet}</p> : <p className="src">{newest ? `${ui.plan.asOf(shortDate(newest))}. ` : ""}{ui.plan.nextWeekNote}</p>}
      {fell ? <p className="src">{en["nosite"]} {info.stateFallbackTest ? ui.plan.stateTest(Math.round(info.stateFallbackTest.sameLevelPct), Math.round(info.stateFallbackTest.highMissedPct)) : ""}</p> : null}
      {cantTell ? <p className="src">{en["day-cant-tell"]}</p> : stale ? <p className="src">{ui.plan.oldReading}</p> : null}
      <p className="src">{en["virus-limit"]} {ui.plan.changes} {ui.plan.weeklyOnly}{banner.some((r) => !isHigh(r.level) && r.freshness !== "cant_tell") ? ` ${ui.plan.lowerNote}` : ""}</p>
    </section>
  );
}

/** One plain line for the printed sheet: the virus levels with the CDC week, as text (no colour needed). */
export function VirusLine({ banner, sample }: { banner: readonly LevelReading[]; sample: boolean }) {
  const shortDate = (iso: string) => formatDay(iso, { month: "short", day: "numeric" });
  const parts = (Object.keys(VIRUS_NAMES) as (keyof typeof VIRUS_NAMES)[]).map((p) => {
    const r = banner.find((x) => x.pathogen === p);
    const state = r?.fallbackFrom ? `, ${ui.plan.stateLevel}` : "";
    const old = r ? tooOldText(r, ui.virus, FORMAT) : null;
    if (old) return `${VIRUS_NAMES[p]}: ${ui.state.cant_tell}, ${old}${state}`;
    return r ? `${VIRUS_NAMES[p]}: ${ui.plan.levelWord(r.level)} (${ui.plan.cdcWeekOf(shortDate(r.week_start))}${state})` : `${VIRUS_NAMES[p]}: ${ui.state.cant_tell}`;
  });
  const note = banner.some((r) => r.freshness === "a_little_old") ? ` ${ui.plan.oldReading}` : "";
  return <p className="src" data-testid="print-virus-line">{ui.plan.bannerTitle}: {parts.join(" · ")}{sample ? " · SAMPLE" : ""}.{note} {en["virus-limit"]}{banner.some((r) => !isHigh(r.level) && r.freshness !== "cant_tell") ? ` ${ui.plan.lowerNote}` : ""}</p>;
}

/** Known days the marks above leave out: low runs after the 3 weeks, and the later days of a platinum drug. Plan and print sheet. */
export function LaterLines({ days, ahead }: { days: readonly DayRisk[]; ahead: readonly DayRisk[] }) {
  const after = lowRunsAfter(days, ahead);
  const later = laterRuns(days, ahead);
  return (
    <>
      {after.length ? <p data-testid="low-after">{ui.plan.lowAfter(after.map(runRange).join(" · "))}</p> : null}
      {later.length ? <p data-testid="later-days">{ui.plan.laterDays(later.map(runRange).join(" · "))}</p> : null}
    </>
  );
}

/** Heading = every run in full ("Mon Dec 21 – Sat Dec 26 · Mon Jan 4 – Sat Jan 9"). Below it, a link to each day. */
export function MostCareful({ days, ahead, banner, doubt, dayHref }: { days: readonly DayRisk[]; ahead: readonly DayRisk[]; banner: readonly LevelReading[]; doubt: DrugDoubt | null; dayHref: (d: string) => string }) {
  const top = mostCarefulDays(days, ahead);
  const low = top ? top.days.filter(isLowCountDay) : [];
  const extra = low.filter((d) => d.extraCare);
  const allExtra = extra.length > 0 && extra.length === low.length;
  // Days whose week has no CDC reading yet say so, with the newest High reading by its date.
  const noReading = noReadingText(low, banner, ui.virus, FORMAT);
  const Icon = top?.kind === "extra_care" ? ShieldAlert : top?.kind === "cold" ? Snowflake : ShieldHalf;
  return (
    <section className="card careful" aria-labelledby="mc">
      <h2 id="mc"><Icon className="ico" aria-hidden="true" />{ui.plan.careful}{top ? `: ${top.runs.map(runRange).join(" · ")}` : ""}</h2>
      {top ? (
        <>
          <p>{allExtra ? ui.virus.dayExtra(highNow(highViruses(extra), ui.virus)) : top.kind === "cold" ? en["day-cold"] : top.kind === "later_possible" ? en["plat-short"] : top.days.every((d) => d.windowSource === "care_team") ? en["day-low-team"] : en["day-low"]}</p>
          {extra.length && !allExtra ? <p><b>{ui.virus.runExtra(extraCareRuns(days).map(runRange).join(" · "), highNow(highViruses(extra), ui.virus))}</b></p> : null}
          {noReading ? <p data-testid="no-reading">{noReading}</p> : null}
          <p className="src">{top.days.map((d) => <Link key={d.date} href={dayHref(d.date)}>{formatDay(d.date, { weekday: "long", month: "short", day: "numeric" })}</Link>).reduce<React.ReactNode[]>((a, x, i) => (i ? [...a, " · ", x] : [x]), [])}</p>
        </>
      ) : <p>{doubt ? ui.plan.noneDrugs : ui.plan.none}</p>}
      <LaterLines days={days} ahead={ahead} />
      <DrugNote doubt={doubt} />
      <ActionCards />
    </section>
  );
}

export function WeekList({ weeks, today, dayHref }: { weeks: readonly Week[]; today: string; dayHref: (d: string) => string }) {
  const titles = [ui.plan.thisWeek, ui.plan.nextWeek, ui.plan.weekAfter, ui.plan.later];
  return (
    <>
      {weeks.map((w, i) => {
        const last = addDays(w.start, 6);
        const first = w.days[0].date; const lastShown = w.days[w.days.length - 1].date;
        return (
          <section key={w.start} aria-labelledby={`wk-${w.start}`}>
            <h2 id={`wk-${w.start}`}>{titles[i] ?? ui.plan.later} · {formatDay(first, { month: "short", day: "numeric" })} – {formatDay(lastShown < last ? lastShown : last, { month: "short", day: "numeric" })}</h2>
            <div className="cal">{chunkQuiet(w.days, today).map((c) => c.kind === "day"
              ? <DayRow key={c.day.date} day={c.day} today={today} href={dayHref(c.day.date)} />
              : (
                <details key={c.days[0]!.date} className="quiet">
                  <summary>{ui.plan.quietRun(formatDay(c.days[0]!.date, { month: "short", day: "numeric" }), formatDay(c.days[c.days.length - 1]!.date, { month: "short", day: "numeric" }), c.days.length)} <span className="show">{ui.plan.quietShow}</span></summary>
                  <div className="cal">{c.days.map((d) => <DayRow key={d.date} day={d} today={today} href={dayHref(d.date)} />)}</div>
                </details>
              ))}</div>
          </section>
        );
      })}
    </>
  );
}

export function Legend() {
  return (
    <section className="card legend" aria-labelledby="lg">
      <h2 id="lg" style={{ marginTop: 0 }}>{ui.plan.legendTitle}</h2>
      <p><b><ShieldAlert className="ico sm" aria-hidden="true" /> {ui.state.extra_care}:</b> {ui.virus.dayExtra(ui.virus.anyHigh)}</p>
      <p><b><ShieldHalf className="ico sm" aria-hidden="true" /> {ui.state.low}:</b> {en["day-low"]}</p>
      <p><b><Snowflake className="ico sm" aria-hidden="true" /> {ui.state.cold}:</b> {en["day-cold"]}</p>
      <p><b><CircleQuestionMark className="ico sm" aria-hidden="true" /> {ui.state.cant_tell}:</b> {en["day-cant-tell"]}</p>
      <p>{ui.plan.notPromise}</p>
    </section>
  );
}
