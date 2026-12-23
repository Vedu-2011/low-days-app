import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { loadPlan } from "@/lib/plan/load";
import { loadReadings } from "@/lib/data/readings";
import { toReading } from "@/lib/plan/readings";
import { buildIcs, reminderDescription, reminderEvents } from "@/lib/plan/reminders";
import { reminderDescriptionEs, reminderEventsEs } from "@/lib/plan/remindersEs";
import { helperWeeks } from "@/lib/plan/helperTexts";
import { careTeamQuestions } from "@/lib/plan/questions";
import { extraCareRuns, lowCountRuns, runRange } from "@/lib/plan/runs";
import { dayExtraText, highNow, highViruses, newestHighLines, noReadingText } from "@/lib/plan/virusWords";
import { buildDays, type LevelReading } from "@/lib/rules";
import { ui } from "@/lib/i18n/ui";
import { uiEs } from "@/app/es/_lib/strings";
import { bannedHits } from "../banned-en";
import { reassuringEs } from "../es/_reassure";

// Job ct1 110: reminders and helper texts must work for dates a person really types, with no virus reading for those weeks.
type Params = Record<string, string>;
const FMT = { week: (iso: string) => iso, level: (l: string) => l };

function planFor(params: Params, today: string, mode: "live" | "sample") {
  vi.stubEnv("LD_TODAY", today);
  vi.stubEnv("LD_DATA", mode);
  const plan = loadPlan(params);
  if (!plan.ok) throw new Error(plan.error.toString());
  const runs = lowCountRuns(plan.days, plan.ahead);
  const ctx = { days: [...plan.days, ...plan.ahead], banner: plan.banner, doubt: plan.doubt };
  return { plan, runs, ctx, events: reminderEvents(runs, plan.info.sample, ctx) };
}
afterEach(() => vi.unstubAllEnvs());

describe("reminders and helper texts for real typed dates", () => {
  for (const mode of ["live", "sample"] as const) {
    it(`${mode} data: chemo Dec 15 gives one reminder for all of day 7 to 12, though those weeks have no reading`, () => {
      const { plan, runs, events } = planFor({ d: "2026-12-15", z: "94110" }, "2026-12-18", mode);
      expect(runs).toEqual([{ start: "2026-12-22", end: "2026-12-27" }]);
      expect(plan.days.some((d) => d.extraCare)).toBe(false);
      expect(events).toHaveLength(1);
      const ics = buildIcs(events, new Date("2026-12-18T12:00:00Z")).replace(/\r\n /g, "");
      expect(ics).toContain("DTSTART;VALUE=DATE:20261222");
      expect(ics).toContain("DTEND;VALUE=DATE:20261228");
      expect(ics).toContain("I can’t tell about the virus");
      expect(ics).not.toMatch(/94110|ZIP|San Francisco|county|20261215|2026-12-15|Extra care/i);
      expect(helperWeeks(runs)[0]!.texts.every((t) => t.body.includes("Tue Dec 22 – Sun Dec 27"))).toBe(true);
    });
  }

  for (const x of ["ABVD", "TCHP", "Keytruda", "chemo", "FOLFOX, Neulasta", "TC + Neulasta"]) {
    it(`"${x}" still gets a reminder, with the ask-your-care-team note`, () => {
      const { runs, events, ctx } = planFor({ d: "2026-12-15", z: "94110", x }, "2026-12-18", "live");
      expect(runs).toEqual([{ start: "2026-12-22", end: "2026-12-27" }]);
      expect(events[0]!.description).toContain("Ask your care team for your exact low days");
      expect(reminderEventsEs(runs, false, ctx)[0]!.description).toContain(uiEs.plan.drugUsual);
    });
  }

  it("a run that is already under way starts today and keeps its real last day", () => {
    const { runs } = planFor({ d: "2026-12-15", z: "94110" }, "2026-12-24", "live");
    expect(runs).toEqual([{ start: "2026-12-24", end: "2026-12-27" }]);
  });

  it("a run that crosses the end of the 3 weeks is not cut", () => {
    const { runs, events } = planFor({ d: "2026-12-28", z: "94110" }, "2026-12-18", "live");
    expect(runs).toEqual([{ start: "2027-01-04", end: "2027-01-09" }]);
    expect(events[0]!.endExclusive).toBe("2027-01-10");
  });

  it("the care team's own days are used, with no drug note", () => {
    const { runs, events } = planFor({ d: "2026-12-15", z: "94110", w: "5-9", x: "ABVD" }, "2026-12-18", "live");
    expect(runs).toEqual([{ start: "2026-12-20", end: "2026-12-24" }]);
    expect(events[0]!.description).not.toContain("exact low days");
  });

  it("a platinum plan says the lowest days may be later", () => {
    const { events, runs, ctx } = planFor({ d: "2026-12-15", z: "94110", x: "cisplatin" }, "2026-12-18", "live");
    expect(events[0]!.description).toMatch(/lowest later than these days\. Ask your care team/);
    expect(reminderEventsEs(runs, false, ctx)[0]!.description).toMatch(/después de estos días/);
  });

  it("no reminder or question line reads as an all-clear, in English or Spanish", () => {
    for (const x of ["", "ABVD", "TC + Neulasta", "cisplatin"]) {
      const { plan, runs, ctx } = planFor({ d: "2026-12-15,2026-12-29", z: "94110", x }, "2026-12-18", "live");
      for (const r of runs) {
        expect(bannedHits(reminderDescription(r, ctx))).toEqual([]);
        expect(reassuringEs(reminderDescriptionEs(r, ctx))).toEqual([]);
      }
      expect(careTeamQuestions(plan.days, plan.input, plan.ahead).flatMap(bannedHits)).toEqual([]);
    }
  });

  it("the questions name EVERY low-count day when no virus reading exists", () => {
    const { plan } = planFor({ d: "2026-12-15,2026-12-29", z: "94110" }, "2026-12-18", "live");
    const q = careTeamQuestions(plan.days, plan.input, plan.ahead).join("\n");
    expect(q).toContain("Tue Dec 22 – Sun Dec 27, Tue Jan 5 – Sun Jan 10 as my low-count days");
  });
});

const TODAY = "2026-12-23";
const read = (pathogen: LevelReading["pathogen"], level: LevelReading["level"], week = "2026-12-20", scope: "county" | "state" = "county"): LevelReading =>
  toReading({ week_start: week, pathogen, level, n_sites: 2 }, scope, scope === "county" ? "06075" : "CA", TODAY);
const lowDays = (readings: LevelReading[]) => buildDays([{ drug_names: [], infusion_date: "2026-12-14", confidence: "sure", source: "typed" }], readings, { today: "2026-12-21", oxaliplatin: "no", horizonDays: 6 });

describe("the app names the virus that is really High (never flu for all three)", () => {
  it("COVID High, flu Low", () => {
    const [day] = lowDays([read("COVID", "High"), read("FluA", "Low")]);
    expect(day!.extraCare).toBe(true);
    expect(dayExtraText(day!, ui.virus)).toBe("Extra care day. Your counts may be low, and COVID is high near you this week. Here is what you can do.");
    expect(dayExtraText(day!, uiEs.virus)).toContain("nivel alto de COVID cerca de usted");
  });
  it("two and three viruses", () => {
    expect(highNow(highViruses(lowDays([read("RSV", "Very High"), read("FluA", "High"), read("COVID", "Moderate")])), ui.virus)).toBe("flu and RSV are");
    expect(highNow(["FluA", "COVID", "RSV"], ui.virus)).toBe("flu, COVID and RSV are");
    expect(highNow(["FluA", "COVID", "RSV"], uiEs.virus)).toBe("gripe, COVID y VSR");
  });
  it("the reminder names it too, and only when every day of the run has it", () => {
    const run = { start: "2026-12-21", end: "2026-12-26" };
    const all = lowDays([read("RSV", "High")]);
    expect(extraCareRuns(all)).toEqual([run]);
    expect(reminderDescription(run, { days: all, banner: [], doubt: null })).toContain("RSV is high near you that week");
    const long = { start: "2026-12-21", end: "2026-12-27" };
    const some = [...all, { ...all[0]!, date: "2026-12-27", extraCare: false, virus: {} }];
    const text = reminderDescription(long, { days: some, banner: [read("RSV", "High")], doubt: null });
    expect(text).not.toContain("high near you that week");
    expect(text).toContain("Some of these days have no CDC virus reading yet");
  });
  it("no page prints the old flu-only lines", () => {
    const root = path.resolve(__dirname, "../..");
    const files = ["app", "components", "lib/plan"].flatMap((d) =>
      (fs.readdirSync(path.join(root, d), { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f)).map((f) => path.join(root, d, f)));
    expect(files.length).toBeGreaterThan(40);
    expect(files.filter((f) => /\["(day-extra|xw-intro)"\]/.test(fs.readFileSync(f, "utf8")))).toEqual([]);
  });
});

describe("the newest reading is a dated line", () => {
  it("names the week, and the state when the reading is the state's", () => {
    const f = { ...FMT, week: () => "Dec 6" };
    expect(newestHighLines([read("FluA", "Very High", "2026-12-06")], ui.virus, f)).toEqual(["Flu was Very High in the CDC week of Dec 6."]);
    expect(newestHighLines([read("COVID", "High", "2026-12-06", "state")], ui.virus, f)).toEqual(["COVID was High in your state in the CDC week of Dec 6."]);
  });
  it("leaves out Moderate and lower, and readings too old to use", () => {
    expect(newestHighLines([read("FluA", "Moderate"), read("RSV", "Low"), read("COVID", "High", "2026-11-22")], ui.virus, FMT)).toEqual([]);
  });
  it("is silent when every day has its own reading", () => {
    expect(noReadingText(lowDays([read("FluA", "High")]), [], ui.virus, FMT)).toBeNull();
  });
});

describe("the sample follows the real rule (Fix 8)", () => {
  beforeEach(() => vi.stubEnv("LD_DATA", "sample"));
  for (const today of ["2026-12-18", "2026-12-19", "2026-12-20", "2026-12-23"]) {
    it(`on ${today}, no reading for a week that is not over`, () => {
      const { readings, info } = loadReadings("06075", "CA", today, true);
      expect(readings).toHaveLength(3);
      for (const r of readings) { expect(r.asOf < today, r.week_start).toBe(true); expect(r.freshness).toBe("fresh"); }
      expect(info.asOf).toBe(readings[0]!.asOf);
    });
  }
  it("Sam's low-count days are marked and have no made-up virus level", () => {
    const { plan, runs, events } = planFor({ demo: "sam" }, "2026-12-18", "sample");
    expect(runs.map(runRange)).toEqual(["Mon Dec 21 – Sat Dec 26", "Mon Jan 4 – Sat Jan 9"]);
    expect(plan.days.flatMap((d) => Object.values(d.virus))).toEqual([]);
    expect(events.map((e) => e.title)).toEqual([expect.stringMatching(/^SAMPLE/), expect.stringMatching(/^SAMPLE/)]);
    expect(events[0]!.description).toContain("Flu was High in the CDC week of Dec 6.");
    expect(events[0]!.description).not.toMatch(/COVID was|RSV was/);
  });
});
