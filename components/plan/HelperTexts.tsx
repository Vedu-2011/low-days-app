"use client";
import { useState } from "react";
import { act } from "@/lib/i18n/actions";
import { smsHref, type HelperWeek } from "@/lib/plan/helperTexts";
import { Copy, Send } from "@/components/Icons";

function One({ id, label, body }: { id: string; label: string; body: string }) {
  const [text, setText] = useState(body);
  const [msg, setMsg] = useState("");
  async function copy() {
    try { await navigator.clipboard.writeText(text); setMsg(act.helpers.copied); } catch { setMsg(act.helpers.pressToCopy); }
  }
  return (
    <div className="card helper-text">
      <h3 style={{ margin: "0 0 8px" }}><label htmlFor={id}>{act.helpers.editLabel(label)}</label></h3>
      <textarea id={id} value={text} onChange={(e) => setText(e.target.value)} rows={5} />
      <a className="btn primary" href={smsHref(text)}><Send className="ico" aria-hidden="true" />{act.helpers.send}</a>
      <button className="btn second" type="button" onClick={copy}><Copy className="ico" aria-hidden="true" />{act.helpers.copy}</button>
      <p role="status" aria-live="polite" className="src">{msg}</p>
    </div>
  );
}

/** Editable texts for each run of low-count days. The links only open the person's own messages app; this page sends nothing. */
export function HelperTexts({ weeks }: { weeks: HelperWeek[] }) {
  return (
    <>
      {weeks.map((w) => (
        <section key={w.start} aria-labelledby={`hw-${w.start}`}>
          <h2 id={`hw-${w.start}`}>{act.helpers.weekOf(w.range)}</h2>
          {w.texts.map((t) => <One key={t.id} id={`ht-${w.start}-${t.id}`} label={t.label} body={t.body} />)}
        </section>
      ))}
    </>
  );
}
