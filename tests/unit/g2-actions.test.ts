import { describe, expect, it } from "vitest";
import { buildDays, type Cycle, type LevelReading } from "@/lib/rules";
import { toReading } from "@/lib/plan/readings";
import { extraCareRuns, runRange } from "@/lib/plan/runs";
import { buildIcs, foldLine, googleCalendarUrl, icsEscape, reminderEvents } from "@/lib/plan/reminders";
import { helperWeeks, smsHref } from "@/lib/plan/helperTexts";
import { careTeamQuestions, questionsAsText } from "@/lib/plan/questions";

const TODAY = "2027-01-04";
const cyc = (date: string, drugs = ["fluorouracil"]): Cycle => ({ drug_names: drugs, infusion_date: date, confidence: "sure", source: "typed" });
const reading = (week: string, level: LevelReading["level"]): LevelReading => toReading({ week_start: week, pathogen: "FluA", level, n_sites: 2 }, "county", "06075", TODAY);
// Chemo Dec 22 2026: usual low days are Dec 29 - Jan 3, so the run crosses New Year.
const days = buildDays([cyc("2026-12-22")], [reading("2026-12-27", "High"), reading("2027-01-03", "High")], { today: TODAY, oxaliplatin: "no", from: "2026-12-21", to: "2027-01-10" });

describe("extra care runs", () => {
  it("finds one run across New Year", () => {
    const runs = extraCareRuns(days);
    expect(runs).toEqual([{ start: "2026-12-29", end: "2027-01-03" }]);
  });
  it("names the range without commas", () => {
    expect(runRange({ start: "2026-12-29", end: "2027-01-03" })).toBe("Tue Dec 29 – Sun Jan 3");
    expect(runRange({ start: "2026-12-29", end: "2026-12-29" })).toBe("Tue Dec 29");
  });
  it("is empty when nothing is extra care", () => {
    expect(extraCareRuns(buildDays([cyc("2026-12-22")], [], { today: TODAY, oxaliplatin: "no", from: "2026-12-21", to: "2027-01-10" }))).toEqual([]);
  });
});

describe(".ics reminders (made in the browser)", () => {
  const events = reminderEvents(extraCareRuns(days), false);
  const ics = buildIcs(events, new Date(Date.UTC(2027, 0, 4, 15, 30, 5)));
  const unfolded = ics.replace(/\r\n /g, "");

  it("has the calendar frame and CRLF line ends", () => {
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
    expect(unfolded).toContain("VERSION:2.0");
    expect(unfolded).toContain("PRODID:");
  });
  it("is all-day, and the end is the day AFTER the last day (right across New Year)", () => {
    expect(unfolded).toContain("DTSTART;VALUE=DATE:20261229");
    expect(unfolded).toContain("DTEND;VALUE=DATE:20270104");
    expect(unfolded).toContain("DTSTAMP:20270104T153005Z");
  });
  it("balances BEGIN/END and keeps lines within 75 bytes", () => {
    for (const k of ["VCALENDAR", "VEVENT", "VALARM"]) {
      expect((ics.match(new RegExp(`BEGIN:${k}`, "g")) ?? []).length).toBe((ics.match(new RegExp(`END:${k}`, "g")) ?? []).length);
    }
    for (const line of ics.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });
  it("holds the week's actions and the fever line", () => {
    expect(unfolded).toContain("100.4");
    expect(unfolded).toContain("care team now");
    expect(unfolded).toMatch(/Stay out of crowded indoor places/);
    expect(unfolded).toMatch(/Wash your hands often/);
    expect(unfolded).toMatch(/not medical advice/i);
  });
  it("has no ZIP code, county or chemo date in it", () => {
    expect(unfolded).not.toMatch(/94110|ZIP|San Francisco|county/i);
    expect(unfolded).not.toContain("20261222");
    expect(unfolded).not.toContain("2026-12-22");
  });
  it("never tells anyone to put off chemo", () => {
    expect(unfolded).not.toMatch(/postpone|forecast|will rise/i);
  });
  it("sets a reminder 9 AM the day before", () => {
    expect(unfolded).toContain("TRIGGER:-PT15H");
  });
  it("marks sample plans SAMPLE", () => {
    expect(reminderEvents(extraCareRuns(days), true)[0]!.title).toMatch(/^SAMPLE/);
  });
  it("escapes commas, semicolons and breaks, and folds long lines without cutting a character", () => {
    expect(icsEscape("a,b;c\nd\\e")).toBe("a\\,b\\;c\\nd\\\\e");
    const folded = foldLine("DESCRIPTION:" + "é".repeat(80));
    for (const part of folded.split("\r\n")) expect(new TextEncoder().encode(part).length).toBeLessThanOrEqual(75);
    expect(folded.replace(/\r\n /g, "")).toBe("DESCRIPTION:" + "é".repeat(80));
  });
  it("makes a Google Calendar link with the same days", () => {
    const u = new URL(googleCalendarUrl(events[0]!));
    expect(u.host).toBe("calendar.google.com");
    expect(u.searchParams.get("dates")).toBe("20261229/20270104");
    expect(u.searchParams.get("details")).toContain("100.4");
  });
});

describe("helper texts", () => {
  const weeks = helperWeeks(extraCareRuns(days));
  it("has groceries, a ride and a stay-away text for each extra care week", () => {
    expect(weeks).toHaveLength(1);
    expect(weeks[0]!.texts.map((t) => t.id)).toEqual(["groceries", "rides", "stayAway"]);
    for (const t of weeks[0]!.texts) expect(t.body).toContain("Tue Dec 29 – Sun Jan 3");
  });
  it("asks people to stay away if they are sick", () => {
    expect(weeks[0]!.texts[2]!.body).toMatch(/stay away.*if you’re sick/i);
  });
  it("leaves out ZIP, county, name and virus numbers", () => {
    for (const t of weeks[0]!.texts) expect(t.body).not.toMatch(/94110|ZIP|county|flu|COVID|RSV|High/i);
  });
  it("builds an sms link that opens the person's own messages", () => {
    const href = smsHref("Hi & thanks, 100%");
    expect(href.startsWith("sms:?&body=")).toBe(true);
    expect(decodeURIComponent(href.slice("sms:?&body=".length))).toBe("Hi & thanks, 100%");
  });
});

describe("questions for my care team", () => {
  const base = { careTeamWindow: null, oxaliplatin: "no" as const };
  it("asks about low days, vaccines and the fever number, and only asks", () => {
    const q = careTeamQuestions(days, base);
    expect(q.some((s) => /my own days/.test(s))).toBe(true);
    expect(q.some((s) => /Which vaccines should the people I live with get/.test(s))).toBe(true);
    expect(q.some((s) => /fever/.test(s))).toBe(true);
    for (const s of q) { expect(s.trim().endsWith("?")).toBe(true); expect(s).not.toMatch(/postpone|delay|skip chemo|you should/i); }
  });
  it("adds the platinum question only when the plan has platinum days", () => {
    expect(careTeamQuestions(days, base).some((s) => /cisplatin|carboplatin/.test(s))).toBe(false);
    const plat = buildDays([cyc("2026-12-22", ["cisplatin"])], [reading("2026-12-27", "High")], { today: TODAY, oxaliplatin: "no", from: "2026-12-21", to: "2027-01-20" });
    expect(careTeamQuestions(plat, base).some((s) => /cisplatin/.test(s))).toBe(true);
  });
  it("uses the care team's own days when the person typed them", () => {
    const q = careTeamQuestions(days, { careTeamWindow: { from_day: 5, to_day: 9 }, oxaliplatin: "no" });
    expect(q[0]).toContain("day 5 to day 9");
  });
  it("asks about oxaliplatin when the person is unsure", () => {
    expect(careTeamQuestions(days, { careTeamWindow: null, oxaliplatin: "unsure" }).some((s) => /oxaliplatin/.test(s))).toBe(true);
    expect(careTeamQuestions(days, base).some((s) => /oxaliplatin/.test(s))).toBe(false);
  });
  it("names the extra care days from the plan", () => {
    expect(careTeamQuestions(days, base).some((s) => s.includes("Tue Dec 29 – Sun Jan 3"))).toBe(true);
  });
  it("copies as a numbered list with the not-medical-advice line", () => {
    const t = questionsAsText(["One?", "Two?"]);
    expect(t).toContain("1. One?");
    expect(t).toContain("2. Two?");
    expect(t).toMatch(/not medical advice/);
  });
});
