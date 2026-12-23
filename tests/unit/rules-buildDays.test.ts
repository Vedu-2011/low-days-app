import { describe, expect, it } from "vitest";
import { addDays, buildDays, freshnessFromAge, isExtraCare, KNOWN_GENERICS, oxaliplatinFromCycles } from "@/lib/rules";
import type { Cycle, LevelReading } from "@/lib/rules";
import lowDays from "../fixtures/low-days.json";
import extraCare from "../fixtures/extra-care.json";

interface FixtureCase {
  id: string;
  input: {
    today: string;
    cycles: { infusion_date: string; drug_names: string[] }[];
    oxaliplatin: "yes" | "no" | "unsure";
    careTeamWindow: { from_day: number; to_day: number } | null;
  };
  expected: Record<"usual_low" | "care_team_low" | "later_possible" | "cold" | "chemo_days", string[]>;
}

const asCycles = (c: FixtureCase["input"]["cycles"]): Cycle[] =>
  c.map((x) => ({ ...x, confidence: "sure" as const, source: "typed" as const }));

describe("buildDays against spec/fixtures/low-days.json", () => {
  for (const c of lowDays.cases as FixtureCase[]) {
    it(`${c.id}`, () => {
      const cycles = asCycles(c.input.cycles);
      const first = cycles[0]!.infusion_date;
      const last = cycles[cycles.length - 1]!.infusion_date;
      const days = buildDays(cycles, [], {
        today: c.input.today, from: first, to: addDays(last, 30),
        oxaliplatin: c.input.oxaliplatin, careTeamWindow: c.input.careTeamWindow,
      });
      const pick = (f: (d: (typeof days)[number]) => boolean) => days.filter(f).map((d) => d.date);
      expect(pick((d) => d.immune === "usual_low" && d.windowSource === "usual")).toEqual(c.expected.usual_low);
      expect(pick((d) => d.immune === "usual_low" && d.windowSource === "care_team")).toEqual(c.expected.care_team_low);
      expect(pick((d) => d.immune === "later_possible")).toEqual(c.expected.later_possible);
      expect(pick((d) => d.cold)).toEqual(c.expected.cold);
      expect(pick((d) => d.isChemoDay)).toEqual(c.expected.chemo_days);
    });
  }
});

describe("buildDays details", () => {
  const cyc = (iso: string, drugs: string[]): Cycle => ({ infusion_date: iso, drug_names: drugs, confidence: "sure", source: "typed" });

  it("day 0 is the infusion day and day 1 the next", () => {
    const d = buildDays([cyc("2026-12-15", ["fluorouracil"])], [], { today: "2026-12-14", from: "2026-12-14", to: "2026-12-16", oxaliplatin: "no" });
    expect(d.map((x) => x.dayIndex)).toEqual([null, 0, 1]);
    expect(d[1]!.state).toBe("chemo");
  });

  it("the usual window is day 7-12: not day 6 and not day 13", () => {
    const d = buildDays([cyc("2026-12-15", ["fluorouracil"])], [], { today: "2026-12-14", from: "2026-12-21", to: "2026-12-28", oxaliplatin: "no" });
    expect(d.filter((x) => x.state === "low").map((x) => x.date)).toEqual(
      ["2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27"]);
  });

  it("care-team window days carry the care-team rule and never the usual 7-12", () => {
    const d = buildDays([cyc("2026-12-15", ["fluorouracil"])], [], {
      today: "2026-12-14", from: "2026-12-15", to: "2026-12-30", oxaliplatin: "no", careTeamWindow: { from_day: 5, to_day: 9 } });
    const team = d.filter((x) => x.state === "low_care_team");
    expect(team).toHaveLength(5);
    expect(team.every((x) => x.why.some((w) => w.rule_id === "override-care-team"))).toBe(true);
    expect(d.some((x) => x.state === "low")).toBe(false);
  });

  it("every low day carries a cited why line with a source link", () => {
    const d = buildDays([cyc("2026-12-01", ["cisplatin"])], [], { today: "2026-12-14", from: "2026-12-01", to: "2026-12-30", oxaliplatin: "no" });
    for (const day of d.filter((x) => x.immune !== "other")) {
      expect(day.why.length).toBeGreaterThan(0);
      for (const w of day.why) expect(w.source_url).toMatch(/^https:\/\//);
    }
    const later = d.find((x) => x.immune === "later_possible")!;
    expect(later.why.map((w) => w.rule_id)).toContain("platinum-later-cisplatin");
  });

  const reading = (pathogen: LevelReading["pathogen"], level: LevelReading["level"], week: string, freshness: LevelReading["freshness"] = "fresh"): LevelReading =>
    ({ scope: "county", fips_or_state: "06075", pathogen, week_start: week, level, n_sites: 2, asOf: week, freshness });

  it("extra care = low-count day + virus High that week; High alone never tints", () => {
    const cycles = [cyc("2026-12-07", ["fluorouracil"])]; // low days 12-14..12-19; today 12-16 is in the week of 12-13
    const days = buildDays(cycles, [reading("FluA", "High", "2026-12-13")], { today: "2026-12-16", from: "2026-12-12", to: "2026-12-20", oxaliplatin: "no" });
    const byDate = Object.fromEntries(days.map((d) => [d.date, d.state]));
    expect(byDate["2026-12-14"]).toBe("extra_care");
    expect(byDate["2026-12-12"]).toBe("none"); // previous week, no reading for it
    expect(byDate["2026-12-20"]).toBe("none"); // week of 12-20 is next week: no reading, no forecast
  });

  it("virus level High on a day that is not a low-count day is 'virus only', not extra care", () => {
    const days = buildDays([cyc("2026-11-01", ["fluorouracil"])], [reading("COVID", "Very High", "2026-12-13")], { today: "2026-12-16", from: "2026-12-16", to: "2026-12-16", oxaliplatin: "no" });
    expect(days[0]!.state).toBe("virus_only");
  });

  it("data older than 14 days gives no extra care and a can't-tell flag", () => {
    const days = buildDays([cyc("2026-12-07", ["fluorouracil"])], [reading("FluA", "Very High", "2026-12-13", "cant_tell")], { today: "2026-12-16", from: "2026-12-16", to: "2026-12-16", oxaliplatin: "no" });
    expect(days[0]!.state).toBe("low");
    expect(days[0]!.flags).toContain("virus_cant_tell");
  });

  it("never returns a forecast field", () => {
    const d = buildDays([cyc("2026-12-15", ["fluorouracil"])], [], { today: "2026-12-14", oxaliplatin: "no" });
    expect(JSON.stringify(d).toLowerCase()).not.toMatch(/forecast|predict|outlook/);
    expect(d).toHaveLength(21);
  });

  // Changed Dec 23 (judge round 3, fix 2): taking the days off read as "no low days". They stay marked, with a flag for the note.
  it("an unknown drug or a growth shot keeps the usual 7-12 days, flagged", () => {
    const known = KNOWN_GENERICS;
    const d = buildDays([cyc("2026-12-15", ["temozolomide"])], [], { today: "2026-12-14", from: "2026-12-20", to: "2026-12-30", oxaliplatin: "no" }, known);
    expect(d.filter((x) => x.state === "low").map((x) => x.dayIndex)).toEqual([7, 8, 9, 10, 11, 12]);
    expect(d.filter((x) => x.flags.includes("unknown_drug"))).toHaveLength(6);
    expect(d.find((x) => x.state === "low")!.why.map((w) => w.rule_id)).toEqual(["nadir-cdc", "nadir-varies"]);
    const g = buildDays([cyc("2026-12-15", ["pegfilgrastim"])], [], { today: "2026-12-14", from: "2026-12-20", to: "2026-12-30", oxaliplatin: "no" }, known);
    expect(g.filter((x) => x.flags.includes("growth_shot"))).toHaveLength(6);
    expect(g.filter((x) => x.state === "low")).toHaveLength(6);
  });

  it("weekly dosing is flagged so the UI does not paint a clean low/not-low pattern", () => {
    const d = buildDays([cyc("2026-12-07", ["paclitaxel"]), cyc("2026-12-14", ["paclitaxel"]), cyc("2026-12-21", ["paclitaxel"])], [],
      { today: "2026-12-07", from: "2026-12-07", to: "2027-01-10", oxaliplatin: "no" });
    expect(d.filter((x) => x.flags.includes("weekly_dosing")).length).toBeGreaterThan(10);
  });

  it("oxaliplatin answer defaults from the drug list", () => {
    expect(oxaliplatinFromCycles([cyc("2026-12-15", ["oxaliplatin"])])).toBe("yes");
    expect(oxaliplatinFromCycles([cyc("2026-12-15", ["docetaxel"])])).toBe("no");
    expect(oxaliplatinFromCycles([{ ...cyc("2026-12-15", ["docetaxel"]), unmatched: ["oxali platin"] }])).toBe("unsure");
  });
});

describe("extra care truth table (spec/fixtures/extra-care.json, 60 rows)", () => {
  type Row = { immune: string; worst_virus_level: string | null; freshness: "fresh" | "a_little_old" | "cant_tell"; state: string | null };
  const rows = extraCare.rows as Row[];
  it("has 60 rows", () => expect(rows).toHaveLength(60));
  it.each(rows.map((r, i) => [i, r] as const))("row %i", (_i, r) => {
    const got = isExtraCare(r.immune as never, r.worst_virus_level as never, r.freshness);
    expect(got ? "extra_care" : null).toBe(r.state);
  });
});

describe("freshness", () => {
  it.each([[0, "fresh"], [7, "fresh"], [8, "a_little_old"], [14, "a_little_old"], [15, "cant_tell"], [30, "cant_tell"]] as const)(
    "age %i -> %s", (age, want) => expect(freshnessFromAge(age)).toBe(want));
});
