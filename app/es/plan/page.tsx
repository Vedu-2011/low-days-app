import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loadPlan } from "@/lib/plan/load";
import { es } from "@/lib/i18n/es";
import { Printer, Send } from "@/components/Icons";
import sam from "@/public-data/sample/sam.json";
import { uiEs, xEs } from "../_lib/strings";
import { formatDayEs } from "../_lib/format";
import { FeverCardEs } from "../_components/FeverCardEs";
import { AlwaysLineEs } from "../_components/AlwaysLineEs";
import { LegendEs, MostCarefulEs, VirusBannerEs, WeekListEs } from "../_components/PlanPartsEs";

export const metadata: Metadata = { title: uiEs.titles.plan };
export const dynamic = "force-dynamic";

export default async function PlanEs({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const plan = loadPlan(sp);
  if (!plan.ok) redirect(plan.esStartHref);
  const { days, ahead, doubt, weeks, input, info, query, today, banner } = plan;
  const dayHref = (d: string) => `/es/day/${d}?${query}`;
  const name = input.demo ? sam.name : "";
  const last = days[days.length - 1].date;
  return (
    <>
      {info.sample ? <p className="sample-pill" role="note">{uiEs.plan.sampleBanner}</p> : null}
      <h1>{name ? uiEs.plan.title(name) : uiEs.plan.mine}</h1>
      <p className="sub">{formatDayEs(days[0].date, { month: "short", day: "numeric" })} – {formatDayEs(last, { month: "short", day: "numeric" })} · {input.county.county}, {input.county.state} · <Link href="/es/start">{xEs.change}</Link> · <Link href={`/plan?${query}`} lang="en">{xEs.langSwitch}</Link></p>
      <AlwaysLineEs />
      <div className="grid2">
        <div>
          <MostCarefulEs days={days} ahead={ahead} banner={banner} doubt={doubt} dayHref={dayHref} />
          {input.oxaliplatin === "unsure" && days.some((d) => d.cold) ? <p className="card">{uiEs.plan.coldAsk}</p> : null}
          {input.careTeamWindow ? <p className="card">{es["ov-done"].replace("[X]", String(input.careTeamWindow.from_day)).replace("[Y]", String(input.careTeamWindow.to_day))}</p> : null}
          <VirusBannerEs banner={banner} info={info} />
          <WeekListEs weeks={weeks} today={today} dayHref={dayHref} />
          <LegendEs />
          <Link className="btn primary noprint" href={`/es/plan/print?${query}`}><Printer className="ico" aria-hidden="true" />{uiEs.plan.print}</Link>
          <Link className="btn second noprint" href={`/es/share?${query}`}><Send className="ico" aria-hidden="true" />{uiEs.plan.share}</Link>
          <p className="src">{uiEs.plan.where}</p>
          <p className="src noprint">{uiEs.plan.addressNote}</p>
        </div>
        <aside><FeverCardEs always={false} /></aside>
      </div>
    </>
  );
}
