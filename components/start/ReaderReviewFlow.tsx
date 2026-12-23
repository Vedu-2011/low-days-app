"use client";
import { useEffect, useRef, useState } from "react";
import { pickFormDates } from "@/lib/reader/pickDates";
import { readerEn, readerEs } from "@/lib/reader/strings";
import { rejectMessageEs } from "@/lib/reader/flagsEs";
import ReaderReview, { type ReviewFlag } from "./ReaderReview";

type Phase = "idle" | "reading" | "review" | "error";
interface ApiCycle { drug_names: string[]; infusion_date: string }
interface ApiBody {
  status: "ok" | "needs_check" | "reject"; cycles: ApiCycle[]; flags: ReviewFlag[]; zip: string | null; today: string;
  careTeamWindow: { from_day: number; to_day: number } | null; feverNote: boolean; message?: string;
}

/** The native file box and textarea have a wide minimum size; this keeps the 375px column from growing sideways. */
const FILL = { width: "100%", minWidth: 0, maxWidth: "100%", boxSizing: "border-box" } as const;

const FORM_SLOTS = ["d1", "d2", "d3"] as const;
const isDay = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d);

function setField(id: string, value: string) {
  const el = document.getElementById(id) as HTMLInputElement | null;
  if (el) el.value = value;
}

/**
 * Photo or pasted text → /api/read-calendar → "Please check these dates" → fills the start form.
 * Not a <form>: it sits inside the page's own form, so every control here is type="button".
 * If anything fails, the message ends in "type your dates" and the normal form below still works.
 */
export default function ReaderReviewFlow({ lang = "en" }: { lang?: "en" | "es" }) {
  const t = lang === "es" ? readerEs : readerEn;
  const [phase, setPhase] = useState<Phase>("idle");
  const [dates, setDates] = useState<string[]>([]);
  const [drugs, setDrugs] = useState("");
  const [zip, setZip] = useState<string | null>(null);
  const [flags, setFlags] = useState<ReviewFlag[]>([]);
  const [fever, setFever] = useState(false);
  const [window_, setWindow] = useState<string>("");
  const [dropped, setDropped] = useState(0);
  const [message, setMessage] = useState("");
  const [text, setText] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (phase === "review") headingRef.current?.focus(); }, [phase]);

  async function send(body: FormData) {
    if (phase === "reading") return;
    setPhase("reading");
    setMessage("");
    try {
      const res = await fetch("/api/read-calendar", { method: "POST", body });
      const j = (await res.json()) as ApiBody;
      if (j.status === "reject" || j.cycles.length === 0) {
        setMessage(lang === "es" ? rejectMessageEs(j.message, j.flags) : (j.message ?? t["rd-err-notcal"]));
        setPhase("error");
        return;
      }
      const { picked, dropped: left } = pickFormDates(j.cycles.map((c) => c.infusion_date), j.today);
      setDates(picked);
      setDropped(left);
      setDrugs([...new Set(j.cycles.filter((c) => picked.includes(c.infusion_date)).flatMap((c) => c.drug_names))].join(", "));
      setFever(j.feverNote);
      setWindow(j.careTeamWindow ? `${j.careTeamWindow.from_day}-${j.careTeamWindow.to_day}` : "");
      setZip(j.zip);
      setFlags(j.flags);
      setPhase("review");
    } catch {
      setMessage(t["rd-err-net"]);
      setPhase("error");
    }
  }

  function onFile(file: File | undefined) {
    if (!file) return;
    const fd = new FormData();
    fd.set("file", file);
    void send(fd);
    if (fileRef.current) fileRef.current.value = ""; // the browser lets go of the photo
  }

  function onText() {
    if (text.trim() === "") return;
    const fd = new FormData();
    fd.set("text", text);
    void send(fd);
  }

  function applyDates() {
    const clean = dates.filter(isDay);
    FORM_SLOTS.forEach((id, i) => setField(id, clean[i] ?? ""));
    setField("x", drugs);
    if (window_) setField("w", window_);
    const zipBox = document.getElementById("z") as HTMLInputElement | null;
    if (zip && /^\d{5}$/.test(zip) && zipBox && !zipBox.value) zipBox.value = zip;
    setPhase("idle");
    setText("");
    document.getElementById("d1")?.focus();
  }

  function typeInstead() {
    setPhase("idle");
    document.getElementById("d1")?.focus();
  }

  if (phase === "review") {
    return (
      <>
        <p role="status" className="sr-only">{t["rd-ready"]}</p>
        <ReaderReview ref={headingRef} dates={dates} flags={flags} fever={fever} lang={lang}
          {...(dropped > 0 ? { note: t["rd-more"] } : {})} onChange={setDates} onUse={applyDates} onType={typeInstead} />
      </>
    );
  }

  return (
    <section className="card" aria-labelledby="rd-h" data-testid="reader-start">
      <h2 id="rd-h" style={{ margin: 0, fontSize: "1.5rem" }}>{t["rd-title"]}</h2>
      <p className="help src">{t["rd-help"]}</p>
      <noscript><p className="help">{t["rd-nojs"]}</p></noscript>
      {phase === "error" && <p className="err" role="alert">{message}</p>}
      <div className="field">
        <label htmlFor="rd-file">{t["rd-pick"]}</label>
        <input id="rd-file" ref={fileRef} type="file" style={FILL} accept="image/png,image/jpeg,application/pdf" aria-busy={phase === "reading"}
          onChange={(e) => onFile(e.target.files?.[0])} />
      </div>
      <div className="field">
        <label htmlFor="rd-text">{t["rd-text-label"]}</label>
        <textarea id="rd-text" rows={4} style={FILL} value={text} onChange={(e) => setText(e.target.value)} aria-busy={phase === "reading"} aria-describedby="rd-text-priv" />
        <p id="rd-text-priv" className="help src" data-testid="text-privacy">{t["rd-text-priv"]}</p>
      </div>
      <button type="button" className="btn second" onClick={onText} aria-disabled={phase === "reading" || text.trim() === ""}>{t["rd-go"]}</button>
      <p role="status" aria-live="polite" className="help">{phase === "reading" ? t["rd-reading"] : ""}</p>
    </section>
  );
}
