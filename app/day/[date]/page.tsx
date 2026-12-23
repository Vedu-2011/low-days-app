import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { loadPlan } from "@/lib/plan/load";
import { chemoAlso, shownDayIndex } from "@/lib/plan/labels";
import { ui } from "@/lib/i18n/ui";
import { en } from "@/lib/i18n/en";
import { formatDay, isRealIsoDate } from "@/lib/dates";
import { dayExtraText, newestHighLines } from "@/lib/plan/virusWords";
import { weekEn } from "@/lib/plan/reminders";
import { STATE_ICON } from "@/components/Icons";
import { ActionCards } from "@/components/Actions";
import { FeverCard } from "@/components/FeverCard";
import { DrugNote } from "@/components/PlanParts";
import { AlwaysLine } from "@/components/AlwaysLine";

export const dynamic = "force-dynamic";

const NOTE: Record<string, string> = { low: en["day-low"], low_care_team: en["day-low-team"], later_possible: en["plat-short"], virus_only: en["day-none"], chemo: en["day-chemo"], cold: en["day-cold"], cant_tell: en["day-cant-tell"], none: en["day-none"] };

export async function generateMetadata({ params }: { params: Promise<{ date: string }> }) {
  const { date } = await params;
  return { title: isRealIsoDate(date) ? `${formatDay(date, { weekday: "long", month: "long", day: "numeric" })} · My plan` : "My plan" };
}

export default async function DayPage({ params, searchParams }: { params: Promise<{ date: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { date } = await params;
  if (!isRealIsoDate(date)) notFound();
  const plan = loadPlan(await searchParams);
  if (!plan.ok) redirect(plan.startHref);
  const day = plan.days.find((d) => d.date === date);
  if (!day) notFound();
  const Icon = STATE_ICON[day.state];
  const levels = Object.values(day.virus);
  const also = chemoAlso(day);
  const alsoExtra = day.extraCare && day.state !== "extra_care";
  return (
    <>
      <p><Link className="tap" href={`/plan?${plan.query}`}>← {ui.day.back}</Link></p>
      {plan.info.sample ? <p className="sample-pill">{ui.plan.sampleBanner}</p> : null}
      <h1>{formatDay(date, { weekday: "long", month: "long", day: "numeric" })}</h1>
      <AlwaysLine />
      <section className="card big" aria-labelledby="st">
        <h2 id="st" style={{ marginTop: 0, display: "flex", gap: 10, alignItems: "center" }}><Icon className="ico" aria-hidden="true" />{ui.state[day.state]}</h2>
        {shownDayIndex(day) !== null ? <p>{ui.day.dayN(shownDayIndex(day)!)}</p> : null}
        <p>{day.state === "extra_care" ? dayExtraText(day, ui.virus) : NOTE[day.state] ?? en["day-low"]}</p>
        <DrugNote doubt={plan.doubt} />
        {alsoExtra ? <p><b>{ui.plan.extraAlso}.</b> {dayExtraText(day, ui.virus)}</p> : null}
        {also === "low" ? <p>{en["day-low"]}</p> : null}
        {day.immune === "later_possible" ? <p>{en["plat-short"]} {ui.plan.platinumAsk}</p> : null}
        {day.flags.includes("oxaliplatin_unsure") ? <p>{ui.plan.coldAsk}</p> : null}
        {levels.length ? (
          <ul>
            {levels.map((r) => <li key={r.pathogen}>{r.pathogen === "FluA" ? ui.plan.flu : r.pathogen === "COVID" ? ui.plan.covid : ui.plan.rsv}: {ui.plan.levelWord(r.level)} · {ui.plan.cdcWeekOf(formatDay(r.week_start, { month: "short", day: "numeric" }))} · {ui.plan.sites(r.n_sites)}{r.fallbackFrom ? ` · ${ui.plan.stateLevel}` : ""}{plan.info.sample ? " · SAMPLE" : ""}{r.freshness === "cant_tell" ? ` · ${en["day-cant-tell"]}` : r.freshness === "a_little_old" ? ` · ${ui.plan.oldReading}` : ""}</li>)}
          </ul>
        ) : <p>{en["day-cant-tell"]} {ui.plan.noReadingDay} {newestHighLines(plan.banner, ui.virus, { week: weekEn, level: ui.plan.levelWord }).join(" ")}</p>}
        {levels.some((r) => r.level === "Low" || r.level === "Very Low") ? <p className="src">{ui.plan.lowerNote}</p> : null}
      </section>
      <section className="card" aria-labelledby="why">
        <h2 id="why" style={{ marginTop: 0 }}>{ui.day.whyTitle}</h2>
        {day.why.length === 0 ? <p>{en["day-none"]}</p> : (
          <ul>
            {day.why.map((w, i) => (
              <li key={`${w.rule_id}-${i}`}>{w.text}{" "}
                {w.source_url ? <a href={w.source_url} target="_blank" rel="noreferrer">{ui.day.sourceWord} ({w.rule_id})</a> : <span className="src">{ui.day.appRule}: {w.rule_id}</span>}
              </li>
            ))}
          </ul>
        )}
        <p className="src">{en["why-varies"]} {en["virus-limit"]}</p>
      </section>
      {day.extraCare || day.state === "extra_care" || day.state === "low" || day.state === "low_care_team" ? <section aria-label={ui.plan.whatYouCanDo}><h2>{ui.plan.whatYouCanDo}</h2><ActionCards /></section> : null}
      <FeverCard always={false} />
    </>
  );
}
