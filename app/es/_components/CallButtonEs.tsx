"use client";
import { useEffect, useState } from "react";
import { Phone } from "lucide-react";
import { uiEs, xEs } from "../_lib/strings";

// Same key as the English CallButton: the number is saved once, on this phone only, and works in both languages. Never sent anywhere.
const KEY = "ld-care-phone";

export function CallButtonEs() {
  const [phone, setPhone] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  useEffect(() => {
    const saved = window.localStorage.getItem(KEY);
    // Reading the saved number after mount keeps server and browser HTML the same.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved) setPhone(saved);
  }, []);

  if (phone && !editing) {
    return (
      <>
        <a className="btn fev" href={`tel:${phone.replace(/[^\d+]/g, "")}`}><Phone className="ico" aria-hidden="true" />{uiEs.fever.call}</a>
        <button type="button" className="btn second" onClick={() => { setDraft(phone); setEditing(true); }}>{xEs.changeNumber}</button>
      </>
    );
  }
  if (!editing) {
    return <button type="button" className="btn fev" onClick={() => setEditing(true)}><Phone className="ico" aria-hidden="true" />{uiEs.fever.add}</button>;
  }
  const digits = draft.replace(/[^\d]/g, "");
  return (
    <form className="field" onSubmit={(e) => { e.preventDefault(); if (digits.length >= 7) { window.localStorage.setItem(KEY, draft.trim()); setPhone(draft.trim()); setEditing(false); } }}>
      <label htmlFor="care-phone">{uiEs.fever.numberLabel}</label>
      <input id="care-phone" type="tel" inputMode="tel" autoComplete="off" value={draft} onChange={(e) => setDraft(e.target.value)} />
      <span className="help">{uiEs.fever.saveHint}</span>
      <button type="submit" className="btn primary" disabled={digits.length < 7}>{uiEs.fever.save}</button>
    </form>
  );
}
