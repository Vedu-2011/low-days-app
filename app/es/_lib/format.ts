// Spanish helpers for the /es pages (ct3). Dates, plan error messages, and rule text.
import { es } from "@/lib/i18n/es";
import type { DayRisk, DayState } from "@/lib/rules";
import { chemoAlso } from "@/lib/plan/labels";
import { uiEs } from "./strings";


/** Same as lib/dates formatDay but in Spanish. `iso` is YYYY-MM-DD; math in UTC so no time-zone drift. */
export function formatDayEs(iso: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", month: "short", day: "numeric" }): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("es-US", { ...opts, timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
}

/** The plan loader writes its error messages in English. Show Spanish instead; never leak the English text. */
export function errorEs(msg: string, fallback: string): string {
  const m = msg.trim();
  if (m === "Please add at least one chemo date.") return "Agregue al menos una fecha de quimio.";
  if (/is not a real date\. Please check it\.$/.test(m)) {
    const d = /^[“"]?([^”"]*)[”"]? is not a real date/.exec(m)?.[1] ?? "";
    return d ? `«${d}» no es una fecha real. Por favor, revísela.` : "Esa no es una fecha real. Por favor, revísela.";
  }
  if (m === "A ZIP code has 5 numbers. Please check it.") return "Un código postal tiene 5 números. Por favor, revíselo.";
  if (m === "We can't find that ZIP code. Please check it.") return "No encontramos ese código postal. Por favor, revíselo.";
  if (m === "Please answer the oxaliplatin question.") return "Por favor, responda la pregunta sobre el oxaliplatino.";
  if (m === "The first day must come before the last day. Please check your numbers.") return es["ov-error"];
  if (m === "I can't read that date. Please type it like 2026-12-15.") return "No puedo leer esa fecha. Por favor, escríbala así: 2026-12-15.";
  if (m === "That date is not on the calendar. Please check it.") return "Esa fecha no está en el calendario. Por favor, revísela.";
  if (m === "That date is too long ago. Please check the year.") return "Esa fecha fue hace demasiado tiempo. Por favor, revise el año.";
  if (m === "That date is more than a year away. Please check the year.") return "Esa fecha está a más de un año de distancia. Por favor, revise el año.";
  const ago = /^That date is more than (\d+) days ago\. Please check it\.$/.exec(m);
  if (ago) return `Esa fecha fue hace más de ${ago[1]} días. Por favor, revísela.`;
  if (m === "That date is more than a year away. Please check it.") return "Esa fecha está a más de un año de distancia. Por favor, revísela.";
  if (m === "Please check your dates.") return "Por favor, revise sus fechas.";
  return fallback;
}

/** Spanish twin of lib/plan/labels labelOf: the state, plus the "also" mark on chemo days. */
export function labelOfEs(state: DayState, also: "extra" | "low" | null): string {
  if (state === "chemo" && also === "extra") return `${uiEs.state.chemo} · ${uiEs.state.extra_care}`;
  if (state === "chemo" && also === "low") return `${uiEs.state.chemo} · ${uiEs.state.low}`;
  return uiEs.state[state];
}

/** Spanish twin of lib/plan/labels dayLabel. */
export function dayLabelEs(day: DayRisk): string {
  return labelOfEs(day.state, chemoAlso(day));
}

/** Spanish text for the rule lines the plan engine attaches to a day ("why this day is marked"). Unknown rule → null (show only the source link). */
export function whyTextEs(ruleId: string, careTeamWindow: { from_day: number; to_day: number } | null): string | null {
  switch (ruleId) {
    case "nadir-cdc": return es["why-nadir"];
    case "nadir-oncolink": return es["why-nadir"];
    case "nadir-oncolink-narrow": return es["why-nadir-wide"];
    case "nadir-varies": return es["why-varies"];
    case "override-care-team":
      return careTeamWindow ? es["ov-done"].replace("[X]", String(careTeamWindow.from_day)).replace("[Y]", String(careTeamWindow.to_day)) : es["day-low-team"];
    case "platinum-later-cisplatin": return es["plat-cis"];
    case "platinum-later-carboplatin": return es["plat-carbo"];
    case "cold-window": return es["why-cold"];
    case "cold-avoid": return es["why-cold-care"];
    case "virus-weekly": return es["virus-limit"];
    case "pre-hands": return es["why-hands"];
    case "pre-crowds": return es["why-crowds"];
    case "pre-sick": return es["why-sick"];
    case "pre-household-flu-shot": return es["why-flu-shot"];
    case "pre-own-vaccines": return es["why-own-vaccine"];
    default: return null;
  }
}

/** Rule ids whose English rule text has a Spanish line in WORDING-ES.md (used by the method page). */
export const RULE_ES: Readonly<Record<string, string>> = {
  "nadir-cdc": es["why-nadir"],
  "nadir-oncolink-narrow": es["why-nadir-wide"],
  "nadir-varies": es["why-varies"],
  "platinum-later-cisplatin": es["plat-cis"],
  "platinum-later-carboplatin": es["plat-carbo"],
  "fever-call": `${es["fever-1"]} ${es["fever-2"]}`,
  "cold-window": es["why-cold"],
  "cold-avoid": es["why-cold-care"],
  "pre-hands": es["why-hands"],
  "pre-crowds": es["why-crowds"],
  "pre-sick": es["why-sick"],
  "pre-household-flu-shot": es["why-flu-shot"],
  "pre-own-vaccines": es["why-own-vaccine"],
  "act-mask": es["act-mask"],
  "act-crowds-nci": es["act-crowds"],
  "act-household-vax": es["act-household"],
  "act-own-vax-timing": es["act-own-vax"],
  "override-care-team": es["ov-help"],
  "phone-device-only": es["priv-phone"],
  "share-link-opaque": es["priv-share"],
  "no-delay-treatment": es["act-no-delay"],
};
