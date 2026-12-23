import Link from "next/link";
import type { DayRisk, DayState } from "@/lib/schema";
import { STATE_ICON } from "./Icons";
import { ui } from "@/lib/i18n/ui";
import { en } from "@/lib/i18n/en";
import { formatDay } from "@/lib/dates";
import { isHigh } from "@/lib/levels";
import { dayExtraText } from "@/lib/plan/virusWords";
import { chemoAlso, shownDayIndex } from "@/lib/plan/labels";
import { ShieldAlert } from "./Icons";

const CLASS: Record<DayState, string> = {
  extra_care: "s-extra", low: "s-low", low_care_team: "s-low", later_possible: "s-low", cold: "s-cold",
  chemo: "s-chemo", virus_only: "s-none", cant_tell: "s-unk", none: "s-none",
};
const NOTE: Record<DayState, string> = {
  extra_care: "", low: en["day-low"], low_care_team: en["day-low-team"], later_possible: en["plat-short"],
  cold: en["day-cold"], chemo: en["day-chemo"], virus_only: ui.day.notUsual, cant_tell: en["day-cant-tell"], none: en["day-none"],
};

export interface DayRowProps { day: DayRisk; today: string; href: string; showDayN?: boolean }

/** One day. Icon + word + tint, never colour alone. */
export function DayRow({ day, today, href, showDayN = true }: DayRowProps) {
  const Icon = STATE_ICON[day.state];
  const note = day.state === "extra_care" ? dayExtraText(day, ui.virus) : NOTE[day.state];
  const [wd, , num] = [formatDay(day.date, { weekday: "short" }), "", formatDay(day.date, { day: "numeric" })];
  const extras = [day.cold && day.state !== "cold" ? ui.state.cold : ""].filter(Boolean);
  const fluHigh = Object.values(day.virus).some((r) => isHigh(r.level) && r.freshness !== "cant_tell");
  // A chemo day inside a low-count window keeps its "Chemo day" label and also carries the extra-care marking.
  const also = chemoAlso(day);
  const alsoExtra = also === "extra" || (day.extraCare && day.state !== "extra_care" && day.state !== "chemo");
  const alsoLow = also === "low";
  const isToday = day.date === today;
  return (
    <Link className={`row ${CLASS[day.state]} ${alsoExtra ? "has-extra" : ""} ${isToday ? "today" : ""}`} href={href}>
      <span className="sr-only">{formatDay(day.date, { weekday: "long", month: "long", day: "numeric" })}{shownDayIndex(day) !== null && showDayN ? `, day ${shownDayIndex(day)}` : ""}. </span>
      <div className="d" aria-hidden="true">{wd}<b>{num}</b>{showDayN && shownDayIndex(day) !== null ? `Day ${shownDayIndex(day)}` : ""}</div>
      <div className="w">
        <span className="l"><Icon className="ico sm" aria-hidden="true" />{ui.state[day.state]}{isToday ? <span className="tag">{ui.plan.today}</span> : null}</span>
        {note ? <span className="n">{note}</span> : null}
        {alsoExtra ? <span className="n also-extra"><ShieldAlert className="ico sm" aria-hidden="true" /><b>{ui.state.extra_care}</b> · {dayExtraText(day, ui.virus)}</span> : null}
        {alsoLow ? <span className="n also-low"><b>{ui.state.low}</b> · {en["day-low"]}</span> : null}
        {extras.length || fluHigh ? <span className="n">{[...extras, fluHigh && day.state !== "extra_care" ? ui.state.virus_only : ""].filter(Boolean).join(" · ")}</span> : null}
      </div>
    </Link>
  );
}
