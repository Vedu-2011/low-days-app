import { ui } from "@/lib/i18n/ui";
import { uiEs } from "@/app/es/_lib/strings";

export type Lang = "en" | "es";

const DATE_OPTS: Intl.DateTimeFormatOptions = { month: "long", day: "numeric", year: "numeric" };
/** The expiry day, in the reader's own time zone. */
export const formatExpiry = (ms: number, lang: Lang) => new Date(ms).toLocaleDateString(lang === "es" ? "es-US" : "en-US", DATE_OPTS);

/**
 * Words for the stateless share link (no server copy). English lives in lib/i18n/ui.ts, Spanish in app/es/_lib/strings.ts
 * (the new Spanish lines were written by ct1 for this change: ct3 should review them, see the handoff).
 */
export function shareCopy(lang: Lang) {
  if (lang === "en") {
    return { ...ui.share, weekdays: ui.weekdays, takeExtraCare: ui.day.takeExtraCare, sampleBanner: ui.plan.sampleBanner, homeHref: "/", homeButton: ui.notFound.button, printHref: "/plan/print" };
  }
  const s = uiEs.share;
  return {
    ...s,
    weekdays: uiEs.weekdays, takeExtraCare: uiEs.day.takeExtraCare, sampleBanner: uiEs.plan.sampleBanner, homeHref: "/es", homeButton: uiEs.notFound.button, printHref: "/es/plan/print",
  };
}
