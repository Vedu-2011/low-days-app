import type { Metadata } from "next";
import { ui } from "@/lib/i18n/ui";
import { en } from "@/lib/i18n/en";
import { prefillFrom } from "@/lib/plan/echo";
import ReaderReviewFlow from "@/components/start/ReaderReviewFlow";
import PhotoPrivacyCard from "@/components/start/PhotoPrivacyCard";

export const metadata: Metadata = { title: ui.titles.start };

/** A plain GET form: works without JavaScript, and every field is reachable by keyboard. */
export default async function Start({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const error = typeof sp.error === "string" ? sp.error : "";
  const zipBad = error.includes("ZIP");
  const pf = prefillFrom(sp);
  const s = ui.start;
  return (
    <>
      <h1>{s.title}</h1>
      <p className="sub">{s.privacy}</p>
      {error ? <p className="err" id="start-error" role="alert"><b>{s.errTitle}.</b> {error}</p> : null}
      <form action="/plan" method="get" className="grid2">
        <div>
          <PhotoPrivacyCard headingLevel={2} />
          <ReaderReviewFlow />
          <fieldset className="card">
            <legend><h2 style={{ margin: 0, fontSize: "1.5rem" }}>{s.step1}</h2></legend>
            <p className="help src">{s.step1Help}</p>
            <div className="field"><label htmlFor="d1">{s.date1}</label><input id="d1" name="d1" type="date" defaultValue={pf.d1} required /></div>
            <div className="field"><label htmlFor="d2">{s.date2}</label><input id="d2" name="d2" type="date" defaultValue={pf.d2} /></div>
            <div className="field"><label htmlFor="d3">{s.date3}</label><input id="d3" name="d3" type="date" defaultValue={pf.d3} /></div>
            <div className="field"><label htmlFor="x">{s.drugs}</label><input id="x" name="x" type="text" autoComplete="off" defaultValue={pf.x} /><span className="help">{s.drugsHelp}</span></div>
          </fieldset>
          <fieldset className="card">
            <legend><h2 style={{ margin: 0, fontSize: "1.5rem" }}>{s.step2}</h2></legend>
            <div className="field"><label htmlFor="z">{s.zip}</label><input id="z" name="z" type="text" inputMode="numeric" autoComplete="postal-code" pattern="[0-9]{5}" maxLength={5} defaultValue={pf.z} required autoFocus={zipBad} aria-invalid={zipBad || undefined} aria-describedby={zipBad ? "start-error" : undefined} /><span className="help">{s.zipHelp}</span></div>
          </fieldset>
          <fieldset className="card">
            <legend><h2 style={{ margin: 0, fontSize: "1.5rem" }}>{s.step3}</h2></legend>
            <label className="choice"><input type="radio" name="o" value="yes" defaultChecked={pf.o === "yes"} />{s.yes}</label>
            <label className="choice"><input type="radio" name="o" value="no" defaultChecked={pf.o === "no"} />{s.no}</label>
            <label className="choice"><input type="radio" name="o" value="unsure" defaultChecked={pf.o === "unsure"} />{s.unsure}</label>
          </fieldset>
          <details className="more">
            <summary>{s.moreTitle}</summary>
            <div className="field"><label htmlFor="w">{en["ov-label"]}</label><input id="w" name="w" type="text" inputMode="text" placeholder="5-9" defaultValue={pf.w} /><span className="help">{en["ov-help"]} Example: 5-9</span></div>
          </details>
          <button className="btn primary" type="submit">{s.submit}</button>
        </div>
        <div>
          <aside className="card">
            <h3>{en["priv-phone"]}</h3>
            <p className="src">You can add your care team’s number on the plan page.</p>
          </aside>
        </div>
      </form>
    </>
  );
}
