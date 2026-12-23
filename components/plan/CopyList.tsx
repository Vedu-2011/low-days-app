"use client";
import { useState } from "react";
import { act } from "@/lib/i18n/actions";
import { Copy } from "@/components/Icons";

export function CopyList({ text }: { text: string }) {
  const [msg, setMsg] = useState("");
  async function copy() {
    try { await navigator.clipboard.writeText(text); setMsg(act.questions.copied); } catch { setMsg(act.questions.pressToCopy); }
  }
  return (
    <>
      <button className="btn second noprint" type="button" onClick={copy}><Copy className="ico" aria-hidden="true" />{act.questions.copy}</button>
      <p role="status" aria-live="polite" className="src noprint">{msg}</p>
    </>
  );
}
