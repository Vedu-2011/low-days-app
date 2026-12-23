import { redirect } from "next/navigation";
import { daysWithTail } from "@/lib/plan/runs";
import { loadPlan } from "@/lib/plan/load";
import { es } from "@/lib/i18n/es";
import { STATE_ICON } from "@/components/Icons";
import { uiEs, xEs } from "../../_lib/strings";
import { formatDayEs, dayLabelEs } from "../../_lib/format";
import { DrugNoteEs, LaterLinesEs, LegendEs } from "../../_components/PlanPartsEs";
import { PrintNowEs } from "../../_components/PrintNowEs";
import { AlwaysLineEs } from "../../_components/AlwaysLineEs";

export const dynamic = "force-dynamic";
export const metadata = { title: uiEs.titles.print };

export default async function PrintPlanEs({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const plan = loadPlan(await searchParams);
  if (!plan.ok) redirect(plan.esStartHref);
  return (
    <div className="print-sheet">
      <PrintNowEs />
      <h1>{uiEs.siteName}: {uiEs.plan.mine}</h1>
      {plan.info.sample ? <p className="sample-pill">{uiEs.plan.sampleBanner}</p> : null}
      <DrugNoteEs doubt={plan.doubt} />
      <table>
        <caption className="sr-only">{xEs.printCaption}</caption>
        <thead><tr><th scope="col">{uiEs.printSheet.day}</th><th scope="col">{uiEs.printSheet.mark}</th></tr></thead>
        <tbody>
          {daysWithTail(plan.days, plan.ahead).filter((d) => d.state !== "none").map((d) => {
            const Icon = STATE_ICON[d.state];
            return <tr key={d.date}><th scope="row">{formatDayEs(d.date, { weekday: "short", month: "short", day: "numeric" })}</th><td><Icon className="ico" aria-hidden="true" /> {dayLabelEs(d)}</td></tr>;
          })}
        </tbody>
      </table>
      <LaterLinesEs days={plan.days} ahead={plan.ahead} />
      <LegendEs />
      <section className="card fever-print"><h2>{es["fever-1"]}</h2><p>{es["fever-2"]}</p><AlwaysLineEs className="always-line" /></section>
      <p className="src">{uiEs.plan.where}</p>
    </div>
  );
}
