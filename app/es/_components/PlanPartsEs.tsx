import Link from "next/link";
import type { DayRisk, LevelReading } from "@/lib/schema";
import type { DataInfo } from "@/lib/data/readings";
import { isHigh } from "@/lib/levels";
import type { Week } from "@/lib/plan/summary";
import { mostCarefulDays, chunkQuiet } from "@/lib/plan/summary";
import { drugNote } from "@/lib/plan/drugNote";
import type { DrugDoubt } from "@/lib/rules";
import { runRangeEs, weekEs } from "@/lib/plan/remindersEs";
import { extraCareRuns, isLowCountDay, laterRuns, lowRunsAfter } from "@/lib/plan/runs";
import { highNow, highViruses, newestUsable, noReadingText, tooOldText, type VirusFormat } from "@/lib/plan/virusWords";
import { addDays } from "@/lib/dates";
import { es } from "@/lib/i18n/es";
import { ShieldAlert, ShieldHalf, Snowflake, Wind, CircleQuestionMark } from "@/components/Icons";
import { uiEs, xEs } from "../_lib/strings";
import { formatDayEs } from "../_lib/format";
import { ActionCardsEs } from "./ActionsEs";
import { DayRowEs } from "./DayRowEs";

const FORMAT: VirusFormat = { week: weekEs, level: uiEs.plan.levelWord };

/** On the plan, every day page and the print sheet when the usual days may not fit the drugs the person typed. */
export function DrugNoteEs({ doubt }: { doubt: DrugDoubt | null }) {
  return doubt ? <p data-testid="drug-note"><b>{drugNote(doubt, uiEs.plan)}</b></p> : null;
}

export function VirusBannerEs({ banner, info }: { banner: readonly LevelReading[]; info: DataInfo }) {
  const names = { FluA: uiEs.plan.flu, COVID: uiEs.plan.covid, RSV: uiEs.plan.rsv } as const;
  const items = (Object.keys(names) as (keyof typeof names)[]).map((p) => ({ p, r: banner.find((x) => x.pathogen === p) }));
  const shortDate = (iso: string) => formatDayEs(iso, { month: "short", day: "numeric" });
  const fell = banner.some((r) => r.fallbackFrom);
  const stale = banner.some((r) => r.freshness === "a_little_old");
  const newest = newestUsable(banner);
  const cantTell = banner.length > 0 && newest === null;
  return (
    <section aria-labelledby="vb">
      <h2 id="vb" style={{ fontSize: "1.25rem", margin: "8px 0" }}>{uiEs.plan.bannerTitle}</h2>
      <ul className="chips" aria-label={uiEs.plan.bannerTitle}>
        {items.map(({ p, r }) => r ? (
          <li key={p} className={`chip ${isHigh(r.level) && r.freshness !== "cant_tell" ? "c-virus" : "c-unk"}`}>
            <Wind className="ico sm" aria-hidden="true" />{names[p]}: {tooOldText(r, uiEs.virus, FORMAT) ? `${uiEs.state.cant_tell} · ${tooOldText(r, uiEs.virus, FORMAT)}` : `${uiEs.plan.levelWord(r.level)} · ${uiEs.plan.cdcWeekOf(shortDate(r.week_start))}`}
            {r.fallbackFrom ? ` · ${uiEs.plan.stateLevel}` : ""}{info.sample ? ` · ${xEs.sampleTag}` : ""}
          </li>
        ) : (
          <li key={p} className="chip c-unk"><CircleQuestionMark className="ico sm" aria-hidden="true" />{names[p]}: {uiEs.state.cant_tell}</li>
        ))}
      </ul>
      {banner.length === 0 ? <p>{es["day-cant-tell"]} {uiEs.plan.noReadingYet}</p> : <p className="src">{newest ? `${uiEs.plan.asOf(shortDate(newest))}. ` : ""}{uiEs.plan.nextWeekNote}</p>}
      {fell ? <p className="src">{es["nosite"]} {info.stateFallbackTest ? uiEs.plan.stateTest(Math.round(info.stateFallbackTest.sameLevelPct), Math.round(info.stateFallbackTest.highMissedPct)) : ""}</p> : null}
      {cantTell ? <p className="src">{es["day-cant-tell"]}</p> : stale ? <p className="src">{uiEs.plan.oldReading}</p> : null}
      <p className="src">{es["virus-limit"]} {uiEs.plan.changes} {uiEs.plan.weeklyOnly}{banner.some((r) => !isHigh(r.level) && r.freshness !== "cant_tell") ? ` ${uiEs.plan.lowerNote}` : ""}</p>
    </section>
  );
}

/** Known days the marks above leave out: low runs after the 3 weeks, and the later days of a platinum drug. Plan and print sheet. */
export function LaterLinesEs({ days, ahead }: { days: readonly DayRisk[]; ahead: readonly DayRisk[] }) {
  const after = lowRunsAfter(days, ahead);
  const later = laterRuns(days, ahead);
  return (
    <>
      {after.length ? <p data-testid="low-after">{uiEs.plan.lowAfter(after.map(runRangeEs).join(" · "))}</p> : null}
      {later.length ? <p data-testid="later-days">{uiEs.plan.laterDays(later.map(runRangeEs).join(" · "))}</p> : null}
    </>
  );
}

/** Every run in full, same as the English page. */
export function MostCarefulEs({ days, ahead, banner, doubt, dayHref }: { days: readonly DayRisk[]; ahead: readonly DayRisk[]; banner: readonly LevelReading[]; doubt: DrugDoubt | null; dayHref: (d: string) => string }) {
  const top = mostCarefulDays(days, ahead);
  const low = top ? top.days.filter(isLowCountDay) : [];
  const extra = low.filter((d) => d.extraCare);
  const allExtra = extra.length > 0 && extra.length === low.length;
  // Days whose week has no CDC reading yet say so, with the newest High reading by its date.
  const noReading = noReadingText(low, banner, uiEs.virus, FORMAT);
  const Icon = top?.kind === "extra_care" ? ShieldAlert : top?.kind === "cold" ? Snowflake : ShieldHalf;
  return (
    <section className="card careful" aria-labelledby="mc">
      <h2 id="mc"><Icon className="ico" aria-hidden="true" />{uiEs.plan.careful}{top ? `: ${top.runs.map(runRangeEs).join(" · ")}` : ""}</h2>
      {top ? (
        <>
          <p>{allExtra ? uiEs.virus.dayExtra(highNow(highViruses(extra), uiEs.virus)) : top.kind === "cold" ? es["day-cold"] : top.kind === "later_possible" ? es["plat-short"] : top.days.every((d) => d.windowSource === "care_team") ? es["day-low-team"] : es["day-low"]}</p>
          {extra.length && !allExtra ? <p><b>{uiEs.virus.runExtra(extraCareRuns(days).map(runRangeEs).join(" · "), highNow(highViruses(extra), uiEs.virus))}</b></p> : null}
          {noReading ? <p data-testid="no-reading">{noReading}</p> : null}
          <p className="src">{top.days.map((d) => <Link key={d.date} href={dayHref(d.date)}>{formatDayEs(d.date, { weekday: "long", month: "short", day: "numeric" })}</Link>).reduce<React.ReactNode[]>((a, x, i) => (i ? [...a, " · ", x] : [x]), [])}</p>
        </>
      ) : <p>{doubt ? uiEs.plan.noneDrugs : uiEs.plan.none}</p>}
      <LaterLinesEs days={days} ahead={ahead} />
      <DrugNoteEs doubt={doubt} />
      <ActionCardsEs />
    </section>
  );
}

export function WeekListEs({ weeks, today, dayHref }: { weeks: readonly Week[]; today: string; dayHref: (d: string) => string }) {
  const titles = [uiEs.plan.thisWeek, uiEs.plan.nextWeek, uiEs.plan.weekAfter, uiEs.plan.later];
  return (
    <>
      {weeks.map((w, i) => {
        const last = addDays(w.start, 6);
        const first = w.days[0].date; const lastShown = w.days[w.days.length - 1].date;
        return (
          <section key={w.start} aria-labelledby={`wk-${w.start}`}>
            <h2 id={`wk-${w.start}`}>{titles[i] ?? uiEs.plan.later} · {formatDayEs(first, { month: "short", day: "numeric" })} – {formatDayEs(lastShown < last ? lastShown : last, { month: "short", day: "numeric" })}</h2>
            <div className="cal">{chunkQuiet(w.days, today).map((c) => c.kind === "day"
              ? <DayRowEs key={c.day.date} day={c.day} today={today} href={dayHref(c.day.date)} />
              : (
                <details key={c.days[0]!.date} className="quiet">
                  <summary>{uiEs.plan.quietRun(formatDayEs(c.days[0]!.date, { month: "short", day: "numeric" }), formatDayEs(c.days[c.days.length - 1]!.date, { month: "short", day: "numeric" }), c.days.length)} <span className="show">{uiEs.plan.quietShow}</span></summary>
                  <div className="cal">{c.days.map((d) => <DayRowEs key={d.date} day={d} today={today} href={dayHref(d.date)} />)}</div>
                </details>
              ))}</div>
          </section>
        );
      })}
    </>
  );
}

export function LegendEs() {
  return (
    <section className="card legend" aria-labelledby="lg">
      <h2 id="lg" style={{ marginTop: 0 }}>{uiEs.plan.legendTitle}</h2>
      <p><b><ShieldAlert className="ico sm" aria-hidden="true" /> {uiEs.state.extra_care}:</b> {uiEs.virus.dayExtra(uiEs.virus.anyHigh)}</p>
      <p><b><ShieldHalf className="ico sm" aria-hidden="true" /> {uiEs.state.low}:</b> {es["day-low"]}</p>
      <p><b><Snowflake className="ico sm" aria-hidden="true" /> {uiEs.state.cold}:</b> {es["day-cold"]}</p>
      <p><b><CircleQuestionMark className="ico sm" aria-hidden="true" /> {uiEs.state.cant_tell}:</b> {es["day-cant-tell"]}</p>
      <p>{uiEs.plan.notPromise}</p>
    </section>
  );
}
