"use client";
import { forwardRef } from "react";
import { readerEn, readerEs } from "@/lib/reader/strings";
import { en } from "@/lib/i18n/en";
import { es } from "@/lib/i18n/es";
import { flagLineEs } from "@/lib/reader/flagsEs";

export interface ReviewFlag { kind: string; detail: string; severity: "check" | "info" }

/** "Please check these dates". Dates only: the person fixes a date, then uses them. */
const ReaderReview = forwardRef<HTMLHeadingElement, {
  dates: string[];
  flags: ReviewFlag[];
  note?: string;
  fever?: boolean;
  lang?: "en" | "es";
  onChange: (next: string[]) => void;
  onUse: () => void;
  onType: () => void;
}>(function ReaderReview(props, headingRef) {
  const t = props.lang === "es" ? readerEs : readerEn;
  const feverLine = props.lang === "es" ? es["act-fever"] : en["act-fever"];
  const notes = props.flags.filter((f) => f.severity === "check");
  return (
    <section className="card" aria-labelledby="rd-review-h" data-testid="reader-review">
      <h2 id="rd-review-h" ref={headingRef} tabIndex={-1} style={{ margin: 0, fontSize: "1.5rem" }}>{t["rd-review-title"]}</h2>
      <p className="help src">{t["rd-review-help"]}</p>
      {props.fever && <p className="err" role="note"><b>{feverLine}</b></p>}
      {props.note && <p className="help">{props.note}</p>}
      {notes.length > 0 && (
        <ul style={{ margin: "0 0 16px", paddingLeft: 20, fontWeight: 700 }}>
          {notes.map((f, i) => <li key={`${f.kind}-${i}`}>{props.lang === "es" ? flagLineEs(f) : f.detail}</li>)}
        </ul>
      )}
      {props.dates.length === 0 ? (
        <p>{t["rd-none"]}</p>
      ) : (
        props.dates.map((d, i) => (
          <div className="field" key={i}>
            <label htmlFor={`rd-date-${i}`}>{t["rd-date"]} {i + 1}</label>
            <input
              id={`rd-date-${i}`}
              type="date"
              value={d}
              onChange={(e) => props.onChange(props.dates.map((x, j) => (j === i ? e.target.value : x)))}
              onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} // Enter must not send the page's form with unchecked dates
            />
          </div>
        ))
      )}
      {props.dates.length > 0 && (
        <button type="button" className="btn primary" onClick={props.onUse}>{t["rd-use"]}</button>
      )}
      <button type="button" className="btn second" onClick={props.onType}>{t["rd-type"]}</button>
    </section>
  );
});

export default ReaderReview;
