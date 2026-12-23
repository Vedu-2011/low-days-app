import Link from "next/link";
import type { DayRisk, DayState } from "@/lib/schema";
import { STATE_ICON } from "@/components/Icons";
import { es } from "@/lib/i18n/es";
import { isHigh } from "@/lib/levels";
import { dayExtraText } from "@/lib/plan/virusWords";
import { chemoAlso, shownDayIndex } from "@/lib/plan/labels";
import { ShieldAlert } from "@/components/Icons";
import { uiEs, xEs } from "../_lib/strings";
import { formatDayEs } from "../_lib/format";

const CLASS: Record<DayState, string> = {
  extra_care: "s-extra", low: "s-low", low_care_team: "s-low", later_possible: "s-low", cold: "s-cold",
  chemo: "s-chemo", virus_only: "s-none", cant_tell: "s-unk", none: "s-none",
};
export const NOTE_ES: Record<DayState, string> = {
  extra_care: "", low: es["day-low"], low_care_team: es["day-low-team"], later_possible: es["plat-short"],
  cold: es["day-cold"], chemo: es["day-chemo"], virus_only: "", cant_tell: es["day-cant-tell"], none: es["day-none"],
};

export function DayRowEs({ day, today, href, showDayN = true }: { day: DayRisk; today: string; href: string; showDayN?: boolean }) {
  const Icon = STATE_ICON[day.state];
  const note = day.state === "extra_care" ? dayExtraText(day, uiEs.virus) : NOTE_ES[day.state];
  const wd = formatDayEs(day.date, { weekday: "short" });
  const num = formatDayEs(day.date, { day: "numeric" });
  const extras = [day.cold && day.state !== "cold" ? uiEs.state.cold : ""].filter(Boolean);
  const fluHigh = Object.values(day.virus).some((r) => isHigh(r.level) && r.freshness !== "cant_tell");
  // A chemo day inside a low-count window keeps its "Día de quimio" label and also carries the extra-care marking.
  const also = chemoAlso(day);
  const alsoExtra = also === "extra" || (day.extraCare && day.state !== "extra_care" && day.state !== "chemo");
  const alsoLow = also === "low";
  const isToday = day.date === today;
  return (
    <Link className={`row ${CLASS[day.state]} ${alsoExtra ? "has-extra" : ""} ${isToday ? "today" : ""}`} href={href}>
      <div className="d">{wd}<b>{num}</b>{showDayN && shownDayIndex(day) !== null ? xEs.dayShort(shownDayIndex(day)!) : ""}</div>
      <div className="w">
        <span className="l"><Icon className="ico sm" aria-hidden="true" />{uiEs.state[day.state]}{isToday ? <span className="tag">{uiEs.plan.today}</span> : null}</span>
        {note ? <span className="n">{note}</span> : null}
        {alsoExtra ? <span className="n also-extra"><ShieldAlert className="ico sm" aria-hidden="true" /><b>{uiEs.state.extra_care}</b> · {dayExtraText(day, uiEs.virus)}</span> : null}
        {alsoLow ? <span className="n also-low"><b>{uiEs.state.low}</b> · {es["day-low"]}</span> : null}
        {extras.length || fluHigh ? <span className="n">{[...extras, fluHigh && day.state !== "extra_care" ? uiEs.state.virus_only : ""].filter(Boolean).join(" · ")}</span> : null}
      </div>
    </Link>
  );
}
