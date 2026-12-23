"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { daysSince, openShareFragment, type OpenResult } from "@/lib/share/link";
import { STATE_ICON } from "../Icons";
import { FeverCard } from "../FeverCard";
import { AlwaysLine } from "../AlwaysLine";
import { ClinicLine } from "../ClinicLine";
import { Legend } from "../PlanParts";
import { FeverCardEs } from "@/app/es/_components/FeverCardEs";
import { LegendEs } from "@/app/es/_components/PlanPartsEs";
import { labelOf } from "@/lib/plan/labels";
import { labelOfEs } from "@/app/es/_lib/format";
import { formatExpiry, shareCopy, type Lang } from "./copy";

/** After this many days the plan is shown with a "may be out of date" note and the clinic line is hidden. */
const STALE_AFTER_DAYS = 7;

/**
 * Helper view. The plan is unlocked here, in the helper's browser, from the part of the address after "#"
 * (which the browser never sends to a server). Weekday names and marks only: no ZIP, no chemo dates, no "Day N".
 */
export function HelperView({ lang }: { lang: Lang }) {
  const t = shareCopy(lang);
  const [result, setResult] = useState<OpenResult | null>(null);
  useEffect(() => {
    let live = true;
    // Opens whatever is after the "#" now, and again if someone pastes a different link into the address bar of this same page.
    const open = () => openShareFragment(window.location.hash).then((r) => { if (live) setResult(r); }, () => { if (live) setResult({ status: "bad" }); });
    void open();
    window.addEventListener("hashchange", open);
    return () => { live = false; window.removeEventListener("hashchange", open); };
  }, []);

  if (!result) return <p role="status">{t.opening}</p>;
  if (result.status !== "ok") {
    return (
      <>
        <h1>{t.notFound}</h1>
        <p>{t.expired}</p>
        <p><Link className="btn primary" href={t.homeHref}>{t.homeButton}</Link></p>
      </>
    );
  }
  const { plan, createdAt, expiresAt } = result;
  const ageDays = daysSince(createdAt);
  const stale = ageDays >= STALE_AFTER_DAYS;
  const weekNames = [t.weekShared, t.weekNext, t.weekAfter];
  return (
    <>
      <h1>{t.helperTitle}</h1>
      <p className="sub">{t.helperNote} {t.helperNoDetails}</p>
      <p className="src">{t.madeAgo(ageDays)} {t.expiresOn(formatExpiry(expiresAt, lang))}</p>
      {lang === "es" ? null : <AlwaysLine />}
      {stale ? <p className="card" role="note">{t.stale}</p> : null}
      {plan.sample ? <p className="sample-pill">{t.sampleBanner}</p> : null}
      {plan.weeks.map((w, wi) => {
        const title = weekNames[wi] ?? t.weekLater(wi);
        return (
          <section key={wi} className="card" aria-label={title}>
            <h2 style={{ marginTop: 0 }}>{title}</h2>
            <ul className="plain">
              {w.days.map((d, di) => {
                const Icon = STATE_ICON[d.state];
                const label = d.state === "cold" || d.state === "later_possible" ? t.takeExtraCare : (lang === "es" ? labelOfEs(d.state, d.also) : labelOf(d.state, d.also));
                return <li key={di} className={`day s-${d.state}`}><Icon className="ico" aria-hidden="true" /> <b>{t.weekdays[d.weekday]}</b> — {label}</li>;
              })}
            </ul>
          </section>
        );
      })}
      {plan.more ? <p className="card" role="note" data-testid="share-more">{t.more}</p> : null}
      {lang === "en" && plan.clinicLine && !stale ? <ClinicLine text={plan.clinicLine} /> : null}
      {lang === "es" ? <LegendEs /> : <Legend />}
      {lang === "es" ? <FeverCardEs call={false} /> : <FeverCard call={false} always={false} />}
    </>
  );
}
