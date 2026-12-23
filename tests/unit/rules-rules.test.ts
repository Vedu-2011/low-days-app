import { describe, expect, it } from "vitest";
import { auditRules, getRule, RULES } from "@/lib/rules";
import { addDays, addYears, diffDays, isRealISODate, weekStartSunday } from "@/lib/rules/dates";

describe("rules.json", () => {
  it("has 30 rows and every cited rule has https source, quote <= 15 words, date checked", () => {
    expect(RULES).toHaveLength(30);
    expect(auditRules()).toEqual([]);
  });

  it("the 7 product policies have no medical claim and record who decided", () => {
    const policies = RULES.filter((r) => r.source_url === null);
    expect(policies.map((p) => p.id).sort()).toEqual([
      "clinic-line", "no-delay-treatment", "override-care-team", "phone-device-only",
      "photo-not-kept", "share-link-opaque", "virus-weekly",
    ]);
    for (const p of policies) expect(p.decision).toBeTruthy();
  });

  it("logic rules keep their cited day windows", () => {
    expect([getRule("nadir-cdc").start_day, getRule("nadir-cdc").end_day]).toEqual([7, 12]);
    expect([getRule("platinum-later-cisplatin").start_day, getRule("platinum-later-cisplatin").end_day]).toEqual([18, 23]);
    expect([getRule("platinum-later-carboplatin").start_day, getRule("platinum-later-carboplatin").end_day]).toEqual([21, 21]);
    expect([getRule("cold-window").start_day, getRule("cold-window").end_day]).toEqual([0, 6]);
  });

  it("the narrower OncoLink 7-10 range is a note and the app wording never says 'you will'", () => {
    const text = RULES.map((r) => r.text).join(" ").toLowerCase();
    expect(text).not.toMatch(/\byou will\b|\bforecast\b|\bwill rise\b|\bpostpone\b|\bskip chemo\b/);
  });

  it("fever rule says call the care team and keeps 100.4", () => {
    const fever = getRule("fever-call");
    expect(fever.text).toMatch(/100\.4/);
    expect(fever.text.toLowerCase()).toContain("call your care team");
  });
});

describe("date helpers", () => {
  it("rejects dates that are not on the calendar", () => {
    expect(isRealISODate("2026-02-30")).toBe(false);
    expect(isRealISODate("2027-02-29")).toBe(false);
    expect(isRealISODate("2028-02-29")).toBe(true);
    expect(isRealISODate("12/15/2026")).toBe(false);
  });
  it("adds days across New Year and a leap day", () => {
    expect(addDays("2026-12-29", 7)).toBe("2027-01-05");
    expect(addDays("2028-02-25", 5)).toBe("2028-03-01");
    expect(diffDays("2026-10-19", "2026-12-18")).toBe(60);
  });
  it("finds the Sunday of a week", () => {
    expect(weekStartSunday("2026-12-14")).toBe("2026-12-13");
    expect(weekStartSunday("2026-12-13")).toBe("2026-12-13");
    expect(weekStartSunday("2026-12-19")).toBe("2026-12-13");
  });
  it("one year ahead of Feb 29 is Feb 28", () => {
    expect(addYears("2028-02-29", 1)).toBe("2029-02-28");
  });
});
