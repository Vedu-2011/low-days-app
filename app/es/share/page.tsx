import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { daysWithTail, moreAfterTail } from "@/lib/plan/runs";
import { makeSharedPlan } from "@/lib/share/snapshot";
import { loadPlan } from "@/lib/plan/load";
import { es } from "@/lib/i18n/es";
import { uiEs } from "../_lib/strings";
import { ShareButtonsEs } from "../_components/ShareButtonsEs";

export const metadata: Metadata = { title: uiEs.titles.share };
export const dynamic = "force-dynamic";

export default async function ShareEs({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const plan = loadPlan(await searchParams);
  if (!plan.ok) redirect(plan.esStartHref);
  return (
    <>
      <p><Link className="tap" href={`/es/plan?${plan.query}`}>← {uiEs.day.back}</Link></p>
      <h1>{uiEs.share.title}</h1>
      <p className="sub">{uiEs.share.lede}</p>
      <section className="card" aria-labelledby="priv-h">
        <h2 id="priv-h" style={{ marginTop: 0, fontSize: "1.25rem" }}>{uiEs.share.privacyTitle}</h2>
        <p>{es["priv-share"]}</p>
        <ul>{uiEs.share.privacyItems.map((t) => <li key={t}>{t}</li>)}</ul>
      </section>
      <p className="src">{uiEs.plan.addressNote}</p>
      {/* The Spanish helper page shows no clinic line, so none is put in the link. */}
      <ShareButtonsEs query={plan.query} plan={makeSharedPlan(daysWithTail(plan.days, plan.ahead), { sample: plan.info.sample, more: moreAfterTail(plan.days, plan.ahead), clinicLine: null })} />
    </>
  );
}
