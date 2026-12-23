"use client";
import { useState } from "react";
import { ui } from "@/lib/i18n/ui";

/** The one line for a nurse or pharmacist, with a Copy button. Nothing is sent anywhere. */
export function ClinicLine({ text }: { text: string }) {
  const [msg, setMsg] = useState("");
  async function copy() {
    try { await navigator.clipboard.writeText(text); setMsg(ui.clinic.copied); } catch { setMsg(ui.clinic.pressToCopy); }
  }
  return (
    <section className="card clinic noprint" aria-labelledby="clinic-h">
      <h2 id="clinic-h" style={{ marginTop: 0, fontSize: "1.25rem" }}>{ui.clinic.title}</h2>
      <p data-testid="clinic-line">{text}</p>
      <button type="button" className="btn second" onClick={copy}>{ui.clinic.copy}</button>
      <p className="src">{ui.clinic.note}</p>
      <p role="status" aria-live="polite">{msg}</p>
    </section>
  );
}
