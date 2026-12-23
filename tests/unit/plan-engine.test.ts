import { describe, expect, it } from "vitest";
import { buildDays, type Cycle, type LevelReading } from "@/lib/rules";
import { toReading, newestPublished } from "@/lib/plan/readings";
import { parseCycles } from "@/lib/schema";
import { chemoAlso, dayLabel } from "@/lib/plan/labels";

const TODAY = "2026-12-18";
const cyc = (date: string, drugs = ["oxaliplatin"]): Cycle => ({ drug_names: drugs, infusion_date: date, confidence: "sure", source: "typed" });
const reading = (week: string, level: LevelReading["level"], pathogen: LevelReading["pathogen"] = "FluA", scope: "county" | "state" = "county", today = TODAY): LevelReading =>
  toReading({ week_start: week, pathogen, level, n_sites: 2 }, scope, scope === "county" ? "06075" : "CA", today, scope === "state" ? "county" : undefined);
const opts = { today: TODAY, oxaliplatin: "no" as const };
const dayOf = (days: ReturnType<typeof buildDays>, date: string) => days.find((d) => d.date === date)!;

describe("no reading yet, never carried forward (planner decision 1)", () => {
  it("a day after the newest CDC week has no virus reading and says so", () => {
    const days = buildDays([cyc("2026-12-14")], [reading("2026-12-06", "Very High")], { ...opts, horizonDays: 14 });
    const d = dayOf(days, "2026-12-22"); // week of Dec 20
    expect(d.virus.FluA).toBeUndefined();
    expect(d.flags).toContain("virus_no_reading");
    expect(d.state).not.toBe("extra_care");
  });
  it("a day inside a published week uses that week's reading", () => {
    const days = buildDays([cyc("2026-12-01")], [reading("2026-12-06", "High")], { ...opts, from: "2026-12-09", to: "2026-12-09" });
    expect(dayOf(days, "2026-12-09").virus.FluA?.level).toBe("High");
    expect(dayOf(days, "2026-12-09").extraCare).toBe(true);
  });
  it("has no forecast field", () => {
    const days = buildDays([cyc("2026-12-14")], [reading("2026-12-06", "High")], opts);
    expect(Object.keys(days[0]!)).not.toContain("forecast");
  });
});

describe("chemo day + extra care (planner decision 4)", () => {
  it("a chemo day inside the low window keeps its label and also carries extra care", () => {
    // Weekly gemcitabine: Dec 8 is day 7 of the Dec 1 cycle (low) and a chemo day itself.
    const days = buildDays([cyc("2026-12-01", ["gemcitabine"]), cyc("2026-12-08", ["gemcitabine"])], [reading("2026-12-06", "High")], { ...opts, from: "2026-12-08", to: "2026-12-08" });
    const d = dayOf(days, "2026-12-08");
    expect(d.isChemoDay).toBe(true);
    expect(d.state).toBe("chemo");
    expect(d.extraCare).toBe(true);
  });
});

describe("freshness 7 / 14 day rule", () => {
  const cases: [string, "fresh" | "a_little_old" | "cant_tell"][] = [
    ["2026-12-12", "fresh"], // asOf Dec 18 → age 0
    ["2026-12-05", "fresh"], // asOf Dec 11 → age 7
    ["2026-12-04", "a_little_old"], // age 8
    ["2026-11-28", "a_little_old"], // asOf Dec 4 → age 14
    ["2026-11-27", "cant_tell"], // age 15
  ];
  it.each(cases)("week %s → %s", (week, want) => {
    expect(reading(week, "High").freshness).toBe(want);
  });
  it("a cant_tell reading never makes extra care", () => {
    const days = buildDays([cyc("2026-11-10")], [reading("2026-11-15", "Very High")], { ...opts, from: "2026-11-19", to: "2026-11-19", today: "2026-12-18" });
    expect(dayOf(days, "2026-11-19").extraCare).toBe(false);
  });
});

describe("county → state fallback", () => {
  it("uses the labelled state row when the county has none", () => {
    const days = buildDays([cyc("2026-12-01")], [reading("2026-12-06", "High", "FluA", "state")], { ...opts, from: "2026-12-09", to: "2026-12-09" });
    const r = dayOf(days, "2026-12-09").virus.FluA;
    expect(r?.fallbackFrom).toBe("county");
    expect(r?.scope).toBe("state");
  });
  it("prefers the county row", () => {
    const days = buildDays([cyc("2026-12-01")], [reading("2026-12-06", "Low"), reading("2026-12-06", "High", "FluA", "state")], { ...opts, from: "2026-12-09", to: "2026-12-09" });
    expect(dayOf(days, "2026-12-09").virus.FluA?.scope).toBe("county");
  });
});

describe("newestPublished (banner)", () => {
  it("skips weeks that have not ended yet and picks the newest per virus", () => {
    const rows = [reading("2026-12-06", "High"), reading("2026-12-13", "Low"), reading("2026-11-29", "Low", "COVID")];
    const out = newestPublished(rows, TODAY);
    expect(out.find((r) => r.pathogen === "FluA")?.week_start).toBe("2026-12-06"); // Dec 13 week ends Dec 19, after today
    expect(out.find((r) => r.pathogen === "COVID")?.week_start).toBe("2026-11-29");
  });
});

describe("platinum", () => {
  it("cisplatin days carry the 'yours may be later' source line", () => {
    const days = buildDays([cyc("2026-12-01", ["cisplatin"])], [], { ...opts, from: "2026-12-19", to: "2026-12-19" });
    const d = dayOf(days, "2026-12-19");
    expect(d.immune).toBe("later_possible");
    expect(d.why.some((w) => w.rule_id.startsWith("platinum-later"))).toBe(true);
  });
});

describe("date validation (fixtures/date-validation.json)", () => {
  const ok = (d: string) => parseCycles([cyc(d)], TODAY).ok;
  it("rejects Feb 30, wrong format, 1999, 61 days ago, >1 year ahead", () => {
    for (const bad of ["2026-02-30", "12/15/2026", "1999-01-01", "2026-10-18", "2028-01-01"]) expect(ok(bad)).toBe(false);
  });
  it("accepts exactly 60 days ago", () => expect(ok("2026-10-19")).toBe(true));
  it("de-dupes and sorts", () => {
    const r = parseCycles([cyc("2026-12-29"), cyc("2026-12-15"), cyc("2026-12-15")], TODAY);
    expect(r.ok && r.cycles.map((c) => c.infusion_date)).toEqual(["2026-12-15", "2026-12-29"]);
  });
  it("gives a readable error, not a crash", () => {
    const r = parseCycles([cyc("2026-02-30")], TODAY);
    expect(!r.ok && r.error).toMatch(/not on the calendar/);
  });
  it("rejects unknown fields (strict)", () => {
    expect(parseCycles([{ ...cyc("2026-12-15"), extra: 1 }], TODAY).ok).toBe(false);
  });
});

describe("chemo day labels", () => {
  it("a chemo day in a low window with no virus data says 'Chemo day · Low counts'", () => {
    const days = buildDays([cyc("2026-12-01", ["gemcitabine"]), cyc("2026-12-08", ["gemcitabine"])], [], { ...opts, from: "2026-12-08", to: "2026-12-08" });
    const d = dayOf(days, "2026-12-08");
    expect(d.state).toBe("chemo");
    expect(chemoAlso(d)).toBe("low");
    expect(dayLabel(d)).toBe("Chemo day · Low counts");
  });
  it("with a High virus week it says 'Chemo day · Extra care'", () => {
    const days = buildDays([cyc("2026-12-01", ["gemcitabine"]), cyc("2026-12-08", ["gemcitabine"])], [reading("2026-12-06", "High")], { ...opts, from: "2026-12-08", to: "2026-12-08" });
    expect(dayLabel(dayOf(days, "2026-12-08"))).toBe("Chemo day · Extra care");
  });
});
