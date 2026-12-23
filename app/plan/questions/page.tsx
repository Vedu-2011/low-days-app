import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loadPlan } from "@/lib/plan/load";
import { act } from "@/lib/i18n/actions";
import { en } from "@/lib/i18n/en";
import { careTeamQuestions, questionsAsText } from "@/lib/plan/questions";
import { CopyList } from "@/components/plan/CopyList";
import { PrintNow } from "@/components/PrintNow";

export const metadata: Metadata = { title: act.questions.pageTitle };
import { AlwaysLine } from "@/components/AlwaysLine";
export const dynamic = "force-dynamic";

export default async function Questions({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const plan = loadPlan(await searchParams);
  if (!plan.ok) redirect(plan.startHref);
  const list = careTeamQuestions(plan.days, plan.input, plan.ahead);
  return (
    <div className="print-sheet">
      <h1>{act.questions.pageTitle}</h1>
      {plan.info.sample ? <p className="sample-pill">{act.samplePill}</p> : null}
      <p className="sub noprint">{act.questions.lede}</p>
      <AlwaysLine />
      <ol className="qlist card" data-testid="questions">
        {list.map((q) => <li key={q}>{q}</li>)}
      </ol>
      <p className="src"><strong>{en["fever-1"]}</strong> {en["fever-2"]}</p>
      <p className="src">{act.questions.note}</p>
      <PrintNow />
      <CopyList text={questionsAsText(list)} />
      <Link className="btn second noprint" href={`/plan?${plan.query}`}>{act.questions.back}</Link>
    </div>
  );
}
