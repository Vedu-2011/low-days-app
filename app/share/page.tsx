import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loadPlan } from "@/lib/plan/load";
import { ui } from "@/lib/i18n/ui";
import { en } from "@/lib/i18n/en";
import { ShareButtons } from "@/components/ShareButtons";
import { clinicLine } from "@/lib/plan/clinic";
import { daysWithTail, moreAfterTail } from "@/lib/plan/runs";
import { makeSharedPlan } from "@/lib/share/snapshot";

export const metadata: Metadata = { title: ui.titles.share };
export const dynamic = "force-dynamic";

export default async function Share({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const plan = loadPlan(await searchParams);
  if (!plan.ok) redirect(plan.startHref);
  return (
    <>
      <p><Link className="tap" href={`/plan?${plan.query}`}>← {ui.day.back}</Link></p>
      <h1>{ui.share.title}</h1>
      <p className="sub">{ui.share.lede}</p>
      <section className="card" aria-labelledby="priv-h">
        <h2 id="priv-h" style={{ marginTop: 0, fontSize: "1.25rem" }}>{ui.share.privacyTitle}</h2>
        <p>{en["priv-share"]}</p>
        <ul>{ui.share.privacyItems.map((t) => <li key={t}>{t}</li>)}</ul>
      </section>
      <p className="src">{ui.plan.addressNote}</p>
      <ShareButtons query={plan.query} plan={makeSharedPlan(daysWithTail(plan.days, plan.ahead), { sample: plan.info.sample, more: moreAfterTail(plan.days, plan.ahead), clinicLine: clinicLine(plan.banner, ui.clinic.patientArea) })} />
    </>
  );
}
