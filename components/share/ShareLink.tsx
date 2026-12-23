"use client";
import { useState } from "react";
import dynamic from "next/dynamic";
import { makeShareFragment } from "@/lib/share/link";
import type { SharedPlan } from "@/lib/share/snapshot";
import { formatExpiry, shareCopy, type Lang } from "./copy";

// The QR code library is only loaded on this page, and only once a link exists.
const ShareQr = dynamic(() => import("../ShareQr"), { ssr: false });

/**
 * Makes the share link ON THIS PHONE. The plan is locked in the browser and put after the "#" of the helper address (lib/share/link.ts).
 * Nothing is sent to a server and nothing is stored, so there is no "stop sharing" button: the page says so in plain words instead.
 */
export function ShareLink({ lang, plan, query }: { lang: Lang; plan: SharedPlan; query: string }) {
  const t = shareCopy(lang);
  const [url, setUrl] = useState("");
  const [expiry, setExpiry] = useState("");
  const [msg, setMsg] = useState("");
  async function make() {
    setMsg("");
    try {
      const { fragment, expiresAt } = await makeShareFragment(plan);
      setUrl(`${window.location.origin}${lang === "es" ? "/es" : ""}/p#${fragment}`);
      setExpiry(formatExpiry(expiresAt, lang));
    } catch { setMsg(t.tryAgain); }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(url); setMsg(t.copied); } catch { setMsg(t.pressToCopy); }
  }
  return (
    <div>
      {!url ? <button className="btn primary" type="button" onClick={make}>{t.make}</button> : (
        <>
          <p className="card" style={{ overflowWrap: "anywhere" }}><a href={url} data-testid="share-url">{url}</a></p>
          <p className="card" data-testid="share-expiry">{t.expiryNote(expiry)}</p>
          <p>{t.qrLead}</p>
          <ShareQr url={url} lang={lang} />
          <button className="btn primary" type="button" onClick={copy}>{t.copy}</button>
          <a className="btn second" href={`sms:?&body=${encodeURIComponent(t.textBody(url))}`}>{t.sms}</a>
        </>
      )}
      <p role="status" aria-live="polite">{msg}</p>
      {msg === t.tryAgain ? <p>{t.printInstead} <a className="tap" href={`${t.printHref}?${query}`}>{t.printLink}</a></p> : null}
    </div>
  );
}
