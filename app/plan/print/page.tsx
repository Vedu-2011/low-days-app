import { redirect } from "next/navigation";
import { loadPlan } from "@/lib/plan/load";
import { ui } from "@/lib/i18n/ui";
import { en } from "@/lib/i18n/en";
import { STATE_ICON } from "@/components/Icons";
import { formatDay } from "@/lib/dates";
import { DrugNote, LaterLines, Legend, VirusLine } from "@/components/PlanParts";
import { PrintNow } from "@/components/PrintNow";
import { PrintPhone } from "@/components/PrintPhone";
import { AlwaysLine } from "@/components/AlwaysLine";

export const dynamic = "force-dynamic";
import { daysWithTail } from "@/lib/plan/runs";
import { dayLabel } from "@/lib/plan/labels";
export const metadata = { title: ui.titles.print };

export default async function PrintPlan({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const plan = loadPlan(await searchParams);
  if (!plan.ok) redirect(plan.startHref);
  return (
    <div className="print-sheet">
      <PrintNow />
      <h1>{ui.siteName}: {ui.plan.mine}</h1>
      {plan.info.sample ? <p className="sample-pill">{ui.plan.sampleBanner}</p> : null}
      <AlwaysLine />
      <DrugNote doubt={plan.doubt} />
      <VirusLine banner={plan.banner} sample={plan.info.sample} />
      <table>
        <caption className="sr-only">Plan by day</caption>
        <thead><tr><th scope="col">{ui.printSheet.day}</th><th scope="col">{ui.printSheet.mark}</th></tr></thead>
        <tbody>
          {daysWithTail(plan.days, plan.ahead).filter((d) => d.state !== "none").map((d) => {
            const Icon = STATE_ICON[d.state];
            return <tr key={d.date}><th scope="row">{formatDay(d.date, { weekday: "short", month: "short", day: "numeric" })}</th><td><Icon className="ico" aria-hidden="true" /> {dayLabel(d)}</td></tr>;
          })}
        </tbody>
      </table>
      <LaterLines days={plan.days} ahead={plan.ahead} />
      <Legend />
      <PrintPhone />
      <section className="card fever-print"><h2>{en["fever-1"]}</h2><p>{en["fever-2"]}</p></section>
      <p className="src">{ui.plan.where}</p>
    </div>
  );
}
