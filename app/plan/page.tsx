import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loadPlan } from "@/lib/plan/load";
import { ui } from "@/lib/i18n/ui";
import { en } from "@/lib/i18n/en";
import { formatDay } from "@/lib/dates";
import { FeverCard } from "@/components/FeverCard";
import { AlwaysLine } from "@/components/AlwaysLine";
import { clinicLine, cdcWeekStamp, areaWords } from "@/lib/plan/clinic";
import { ClinicLine } from "@/components/ClinicLine";
import { Legend, MostCareful, VirusBanner, WeekList } from "@/components/PlanParts";
import { Printer, Send } from "@/components/Icons";
import { DoItForMe } from "@/components/plan/DoItForMe";
import { SavePlanLocally } from "@/components/plan/SavePlanLocally";
import sam from "@/public-data/sample/sam.json";

export const metadata: Metadata = { title: ui.titles.plan };
export const dynamic = "force-dynamic";

export default async function Plan({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const plan = loadPlan(sp);
  if (!plan.ok) redirect(plan.startHref);
  const { days, ahead, doubt, weeks, input, info, query, today, banner } = plan;
  const dayHref = (d: string) => `/day/${d}?${query}`;
  const name = input.demo ? sam.name : "";
  const last = days[days.length - 1].date;
  const clinic = clinicLine(banner, areaWords(banner, input.county.county, input.county.state), cdcWeekStamp);
  return (
    <>
      {info.sample ? <p className="sample-pill" role="note">{ui.plan.sampleBanner}</p> : null}
      <h1>{name ? ui.plan.title(name) : ui.plan.mine}</h1>
      <p className="sub">{formatDay(days[0].date, { month: "short", day: "numeric" })} – {formatDay(last, { month: "short", day: "numeric" })} · {input.county.county}, {input.county.state} · <Link href="/start">Change</Link></p>
      <AlwaysLine />
      <div className="grid2">
        <div>
          <DoItForMe days={days} ahead={ahead} banner={banner} doubt={doubt} query={query} sample={info.sample} />
          <MostCareful days={days} ahead={ahead} banner={banner} doubt={doubt} dayHref={dayHref} />
          {input.oxaliplatin === "unsure" && days.some((d) => d.cold) ? <p className="card">{ui.plan.coldAsk}</p> : null}
          {input.careTeamWindow ? <p className="card">{en["ov-done"].replace("[X]", String(input.careTeamWindow.from_day)).replace("[Y]", String(input.careTeamWindow.to_day))}</p> : null}
          <VirusBanner banner={banner} info={info} />
          <WeekList weeks={weeks} today={today} dayHref={dayHref} />
          <Legend />
          {clinic ? <ClinicLine text={clinic} /> : null}
          <Link className="btn primary noprint" href={`/plan/print?${query}`}><Printer className="ico" aria-hidden="true" />{ui.plan.print}</Link>
          <Link className="btn second noprint" href={`/share?${query}`}><Send className="ico" aria-hidden="true" />{ui.plan.share}</Link>
          <p className="src">{ui.plan.where}</p>
          <p className="src noprint">{ui.plan.addressNote}</p>
          {!input.demo ? <SavePlanLocally query={query} /> : null}
        </div>
        <aside><FeverCard always={false} /></aside>
      </div>
    </>
  );
}
