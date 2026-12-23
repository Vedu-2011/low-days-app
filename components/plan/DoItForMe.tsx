import Link from "next/link";
import { act } from "@/lib/i18n/actions";
import { reminderEvents } from "@/lib/plan/reminders";
import { laterRuns, lowCountRuns, runRange } from "@/lib/plan/runs";
import type { DayRisk, LevelReading } from "@/lib/schema";
import type { DrugDoubt } from "@/lib/rules";
import { ui } from "@/lib/i18n/ui";
import { ClipboardList, MessageSquareText } from "@/components/Icons";
import { ReminderActions } from "./ReminderActions";

/** The three things the app does for the person: reminders on their calendar, texts to their helpers, questions for their care team. */
export function DoItForMe({ days, ahead, banner, doubt, query, sample }: { days: readonly DayRisk[]; ahead: readonly DayRisk[]; banner: readonly LevelReading[]; doubt: DrugDoubt | null; query: string; sample: boolean }) {
  const runs = lowCountRuns(days, ahead);
  const later = laterRuns(days, ahead);
  const events = reminderEvents(runs, sample, { days: [...days, ...ahead], banner, doubt });
  return (
    <section className="card do-it noprint" aria-labelledby="doit">
      <h2 id="doit" style={{ marginTop: 0 }}>{act.title}</h2>
      <p>{act.lede}</p>
      <h3>{act.remind.title}</h3>
      <p className="src">{act.remind.help}</p>
      <ReminderActions events={events} ranges={runs.map(runRange)} none={later.length ? ui.plan.laterDays(later.map(runRange).join(" · ")) : doubt ? ui.plan.noneDrugs : act.remind.none} />
      <h3>{act.helpers.title}</h3>
      <p className="src">{act.helpers.help}</p>
      <Link className="btn second" href={`/plan/helpers?${query}`}><MessageSquareText className="ico" aria-hidden="true" />{act.helpers.button}</Link>
      <h3>{act.questions.title}</h3>
      <p className="src">{act.questions.help}</p>
      <Link className="btn second" href={`/plan/questions?${query}`}><ClipboardList className="ico" aria-hidden="true" />{act.questions.button}</Link>
    </section>
  );
}
