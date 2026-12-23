import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loadPlan } from "@/lib/plan/load";
import { act } from "@/lib/i18n/actions";
import { ui } from "@/lib/i18n/ui";
import { DrugNote } from "@/components/PlanParts";
import { laterRuns, lowCountRuns, runRange } from "@/lib/plan/runs";
import { helperWeeks } from "@/lib/plan/helperTexts";
import { AlwaysLine } from "@/components/AlwaysLine";
import { HelperTexts } from "@/components/plan/HelperTexts";

export const metadata: Metadata = { title: act.helpers.pageTitle };
export const dynamic = "force-dynamic";

export default async function Helpers({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const plan = loadPlan(await searchParams);
  if (!plan.ok) redirect(plan.startHref);
  const weeks = helperWeeks(lowCountRuns(plan.days, plan.ahead));
  const later = laterRuns(plan.days, plan.ahead);
  return (
    <>
      <h1>{act.helpers.pageTitle}</h1>
      <p className="sub">{act.helpers.lede}</p>
      <AlwaysLine />
      {weeks.length ? <HelperTexts weeks={weeks} /> : later.length ? null : <p className="card">{plan.doubt ? ui.plan.noneDrugs : act.helpers.none}</p>}
      {later.length ? <p className="card">{ui.plan.laterDays(later.map(runRange).join(" · "))}</p> : null}
      <DrugNote doubt={plan.doubt} />
      <p className="src">{act.helpers.note}</p>
      <Link className="btn second" href={`/plan?${plan.query}`}>{act.helpers.back}</Link>
    </>
  );
}
