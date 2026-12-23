import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { loadPlan } from "@/lib/plan/load";
import { es } from "@/lib/i18n/es";
import { isRealIsoDate } from "@/lib/dates";
import { chemoAlso, shownDayIndex } from "@/lib/plan/labels";
import { dayExtraText, newestHighLines } from "@/lib/plan/virusWords";
import { weekEs } from "@/lib/plan/remindersEs";
import { STATE_ICON } from "@/components/Icons";
import { uiEs, xEs } from "../../_lib/strings";
import { formatDayEs, whyTextEs } from "../../_lib/format";
import { ActionCardsEs } from "../../_components/ActionsEs";
import { FeverCardEs } from "../../_components/FeverCardEs";
import { DrugNoteEs } from "../../_components/PlanPartsEs";
import { AlwaysLineEs } from "../../_components/AlwaysLineEs";

export const dynamic = "force-dynamic";

const NOTE: Record<string, string> = { low: es["day-low"], low_care_team: es["day-low-team"], later_possible: es["plat-short"], virus_only: es["day-none"], chemo: es["day-chemo"], cold: es["day-cold"], cant_tell: es["day-cant-tell"], none: es["day-none"] };

export async function generateMetadata({ params }: { params: Promise<{ date: string }> }) {
  const { date } = await params;
  return { title: isRealIsoDate(date) ? `${formatDayEs(date, { weekday: "long", month: "long", day: "numeric" })} · Mi plan` : "Mi plan" };
}

export default async function DayPageEs({ params, searchParams }: { params: Promise<{ date: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { date } = await params;
  if (!isRealIsoDate(date)) notFound();
  const plan = loadPlan(await searchParams);
  if (!plan.ok) redirect(plan.esStartHref);
  const day = plan.days.find((d) => d.date === date);
  if (!day) notFound();
  const Icon = STATE_ICON[day.state];
  const levels = Object.values(day.virus);
  const also = chemoAlso(day);
  const alsoExtra = day.extraCare && day.state !== "extra_care";
  const pathogen = (p: string) => (p === "FluA" ? uiEs.plan.flu : p === "COVID" ? uiEs.plan.covid : uiEs.plan.rsv);
  return (
    <>
      <p><Link className="tap" href={`/es/plan?${plan.query}`}>← {uiEs.day.back}</Link></p>
      {plan.info.sample ? <p className="sample-pill">{uiEs.plan.sampleBanner}</p> : null}
      <h1>{formatDayEs(date, { weekday: "long", month: "long", day: "numeric" })}</h1>
      <section className="card big" aria-labelledby="st">
        <h2 id="st" style={{ marginTop: 0, display: "flex", gap: 10, alignItems: "center" }}><Icon className="ico" aria-hidden="true" />{uiEs.state[day.state]}</h2>
        {shownDayIndex(day) !== null ? <p>{uiEs.day.dayN(shownDayIndex(day)!)}</p> : null}
        <p>{day.state === "extra_care" ? dayExtraText(day, uiEs.virus) : NOTE[day.state] ?? es["day-low"]}</p>
        <DrugNoteEs doubt={plan.doubt} />
        {alsoExtra ? <p><b>{uiEs.plan.extraAlso}.</b> {dayExtraText(day, uiEs.virus)}</p> : null}
        {also === "low" ? <p>{es["day-low"]}</p> : null}
        {day.immune === "later_possible" ? <p>{es["plat-short"]} {uiEs.plan.platinumAsk}</p> : null}
        {day.flags.includes("oxaliplatin_unsure") ? <p>{uiEs.plan.coldAsk}</p> : null}
        {levels.length ? (
          <ul>
            {levels.map((r) => <li key={r.pathogen}>{pathogen(r.pathogen)}: {xEs.levels[r.level] ?? r.level} · {uiEs.plan.cdcWeekOf(formatDayEs(r.week_start, { month: "short", day: "numeric" }))} · {uiEs.plan.sites(r.n_sites)}{r.fallbackFrom ? ` · ${uiEs.plan.stateLevel}` : ""}{plan.info.sample ? ` · ${xEs.sampleTag}` : ""}</li>)}
          </ul>
        ) : <p>{es["day-cant-tell"]} {uiEs.plan.noReadingDay} {newestHighLines(plan.banner, uiEs.virus, { week: weekEs, level: uiEs.plan.levelWord }).join(" ")}</p>}
      </section>
      <AlwaysLineEs />
      <section className="card" aria-labelledby="why">
        <h2 id="why" style={{ marginTop: 0 }}>{uiEs.day.whyTitle}</h2>
        {day.why.length === 0 ? <p>{es["day-none"]}</p> : (
          <ul>
            {day.why.map((w, i) => {
              const text = whyTextEs(w.rule_id, plan.input.careTeamWindow);
              return (
                <li key={`${w.rule_id}-${i}`}>{text ? <>{text}{" "}</> : null}
                  {w.source_url ? <a href={w.source_url} target="_blank" rel="noreferrer">{uiEs.day.sourceWord} ({xEs.inEnglish}; {w.rule_id})</a> : <span className="src">{uiEs.day.appRule}: {w.rule_id}</span>}
                </li>
              );
            })}
          </ul>
        )}
        <p className="src">{es["why-varies"]} {es["virus-limit"]}</p>
      </section>
      {day.extraCare || day.state === "extra_care" || day.state === "low" || day.state === "low_care_team" ? <section aria-label={uiEs.plan.whatYouCanDo}><h2>{uiEs.plan.whatYouCanDo}</h2><ActionCardsEs /></section> : null}
      <FeverCardEs always={false} />
    </>
  );
}
