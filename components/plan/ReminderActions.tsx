"use client";
import { useState } from "react";
import { act } from "@/lib/i18n/actions";
import { buildIcs, googleCalendarUrl, type ReminderEvent } from "@/lib/plan/reminders";
import { CalendarPlus } from "@/components/Icons";

/** Makes the calendar file in this browser and hands it to the phone. No server sees the dates. */
export function ReminderActions({ events, ranges, none }: { events: ReminderEvent[]; ranges: string[]; none: string }) {
  const [msg, setMsg] = useState("");
  if (events.length === 0) return <p className="src">{none}</p>;
  function download() {
    const blob = new Blob([buildIcs(events, new Date())], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = act.remind.fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setMsg(act.remind.done(events.length));
  }
  return (
    <div>
      <button className="btn primary noprint" type="button" onClick={download}><CalendarPlus className="ico" aria-hidden="true" />{act.remind.button}</button>
      <p role="status" aria-live="polite" className="src" data-testid="remind-status">{msg}</p>
      <p className="src">{act.remind.google}</p>
      <ul className="plain">
        {events.map((e, i) => (
          <li key={e.start}><a className="tap" href={googleCalendarUrl(e)} target="_blank" rel="noreferrer">{act.remind.googleLink(ranges[i]!)}</a></li>
        ))}
      </ul>
      <p className="src">{act.remind.privacy}</p>
    </div>
  );
}
