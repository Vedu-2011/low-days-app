"use client";
import { useState } from "react";
import { Phone } from "lucide-react";
import { ui } from "@/lib/i18n/ui";
import { MIN_PHONE_DIGITS } from "@/lib/plan/phone";
import { savePhone, useSavedPhone } from "./usePhone";

/** The care team's number lives in this browser only (localStorage). It is never sent anywhere. */
export function CallButton() {
  const phone = useSavedPhone();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  if (phone && !editing) {
    return (
      <>
        <a className="btn fev" href={`tel:${phone.replace(/[^\d+]/g, "")}`} aria-label={`${ui.fever.call}, ${phone}`}><Phone className="ico" aria-hidden="true" />{ui.fever.call}</a>
        <button type="button" className="btn second" onClick={() => { setDraft(phone); setEditing(true); }}>Change number</button>
      </>
    );
  }
  if (!editing) {
    return <button type="button" className="btn fev" onClick={() => setEditing(true)}><Phone className="ico" aria-hidden="true" />{ui.fever.add}</button>;
  }
  const digits = draft.replace(/[^\d]/g, "");
  return (
    <form className="field" onSubmit={(e) => { e.preventDefault(); if (digits.length >= MIN_PHONE_DIGITS) { savePhone(draft.trim()); setEditing(false); } }}>
      <label htmlFor="care-phone">{ui.fever.numberLabel}</label>
      <input id="care-phone" type="tel" inputMode="tel" autoComplete="off" value={draft} onChange={(e) => setDraft(e.target.value)} />
      <span className="help">{ui.fever.saveHint}</span>
      <button type="submit" className="btn primary" disabled={digits.length < MIN_PHONE_DIGITS}>{ui.fever.save}</button>
    </form>
  );
}
