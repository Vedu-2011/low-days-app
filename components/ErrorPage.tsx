"use client";
import Link from "next/link";
import { en } from "@/lib/i18n/en";
import { es } from "@/lib/i18n/es";
import { ui } from "@/lib/i18n/ui";
import { uiEs } from "@/app/es/_lib/strings";

/** A calm page for the day something breaks. No error text, no stack, and the fever line stays visible. */
export function ErrorPage({ lang, reset }: { lang: "en" | "es"; reset: () => void }) {
  const t = lang === "es" ? uiEs.errorPage : ui.errorPage;
  const words = lang === "es" ? es : en;
  return (
    <>
      <h1>{t.title}</h1>
      <p>{t.body}</p>
      <p>
        <button className="btn primary" type="button" onClick={reset}>{t.retry}</button>
        <Link className="btn second" href={lang === "es" ? "/es" : "/"}>{t.home}</Link>
      </p>
      <section className="card fever" aria-label={words["fever-1"]}>
        <p><b>{words["fever-1"]}</b> {words["fever-2"]}</p>
      </section>
    </>
  );
}
