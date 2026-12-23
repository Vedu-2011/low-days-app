import { describe, expect, it } from "vitest";
import { buildDays, type Cycle, type LevelReading } from "@/lib/rules";
import { addDays } from "@/lib/dates";
import { toReading } from "@/lib/plan/readings";
import { mostCarefulDays } from "@/lib/plan/summary";
import { lowCountRuns, lowRunsAfter, runRange } from "@/lib/plan/runs";

// Judge round 3, fix 1: the banner showed 3 low-count days when there were more. A cut list reads as "the other days are not low".
const cyc = (date: string, drugs = ["fluorouracil"]): Cycle => ({ drug_names: drugs, infusion_date: date, confidence: "sure", source: "typed" });
const plan = (chemo: string[], today: string, extra: { readings?: LevelReading[]; w?: { from_day: number; to_day: number }; drugs?: string[]; oxa?: "yes" | "no" } = {}) => {
  const all = buildDays(chemo.map((d) => cyc(d, extra.drugs)), extra.readings ?? [], { today, oxaliplatin: extra.oxa ?? "no", careTeamWindow: extra.w ?? null, horizonDays: 21 + 90 });
  return { days: all.slice(0, 21), ahead: all.slice(21) };
};
const heading = (p: ReturnType<typeof plan>) => mostCarefulDays(p.days, p.ahead)!.runs.map(runRange).join(" · ");

describe("the banner lists every low-count day", () => {
  it.each([
    [4, "2026-12-25", "Fri Dec 25 – Mon Dec 28"],
    [5, "2026-12-24", "Thu Dec 24 – Mon Dec 28"],
    [6, "2026-12-23", "Wed Dec 23 – Mon Dec 28"],
  ])("%i low-count days left", (n, today, range) => {
    const p = plan(["2026-12-16"], today); // day 7 = Dec 23, day 12 = Dec 28
    const top = mostCarefulDays(p.days, p.ahead)!;
    expect(top.kind).toBe("low");
    expect(top.days).toHaveLength(n);
    expect(heading(p)).toBe(range);
  });
  it("shows two chemo rounds as two full ranges", () => {
    expect(heading(plan(["2026-12-14", "2026-12-28"], "2026-12-18"))).toBe("Mon Dec 21 – Sat Dec 26 · Mon Jan 4 – Sat Jan 9");
  });
  it("shows a long care-team window in full", () => {
    const p = plan(["2026-12-14"], "2026-12-18", { w: { from_day: 5, to_day: 16 } });
    expect(mostCarefulDays(p.days, p.ahead)!.kind).toBe("low_care_team");
    expect(heading(p)).toBe("Sat Dec 19 – Wed Dec 30");
  });
  it("keeps the low days with no High reading when only some days have one", () => {
    // High for the week of Dec 20 only: Dec 24-26 are extra care, Dec 27-29 are low. Both must be listed.
    const readings = [toReading({ week_start: "2026-12-20", pathogen: "FluA", level: "High", n_sites: 2 }, "county", "06075", "2026-12-22")];
    const p = plan(["2026-12-17"], "2026-12-22", { readings });
    const top = mostCarefulDays(p.days, p.ahead)!;
    expect(top.kind).toBe("extra_care");
    expect(top.days).toHaveLength(6);
    expect(heading(p)).toBe("Thu Dec 24 – Tue Dec 29");
  });
  it("keeps the next chemo day when it falls inside the low days", () => {
    const p = plan(["2026-12-14", "2026-12-23"], "2026-12-18");
    expect(p.days.find((d) => d.date === "2026-12-23")!.state).toBe("chemo");
    expect(heading(p)).toBe("Mon Dec 21 – Sat Dec 26 · Wed Dec 30 – Mon Jan 4");
  });
  it("does not end early when the low days cross the end of the 3 weeks", () => {
    const p = plan(["2027-01-01"], "2026-12-23"); // the plan's last day is Jan 12; day 12 is Jan 13
    expect(p.days[20]!.date).toBe("2027-01-12");
    expect(heading(p)).toBe("Fri Jan 8 – Wed Jan 13");
    expect(lowCountRuns(p.days, p.ahead)).toEqual([{ start: "2027-01-08", end: "2027-01-13" }]);
    expect(mostCarefulDays(p.days, p.ahead)!.days.every((d) => d.date <= "2027-01-12")).toBe(true); // links stay inside the plan
  });
  it("a round that starts after the 3 weeks is not in the heading, but it is known and gets a reminder", () => {
    const p = plan(["2027-01-10"], "2026-12-23");
    expect(mostCarefulDays(p.days, p.ahead)).toBeNull();
    expect(lowRunsAfter(p.days, p.ahead)).toEqual([{ start: "2027-01-17", end: "2027-01-22" }]);
    expect(lowCountRuns(p.days, p.ahead)).toEqual(lowRunsAfter(p.days, p.ahead));
  });
  it("lists all cold days when there is no low-count day, and every day is one the run covers", () => {
    const p = plan(["2027-01-08"], "2026-12-23", { oxa: "yes" });
    const top = mostCarefulDays(p.days, p.ahead)!;
    expect(top.kind).toBe("cold");
    expect(top.days[0]!.date).toBe("2027-01-08");
    expect(top.runs[0]!.end >= addDays("2027-01-08", 4)).toBe(true);
  });
});
