import { describe, expect, it } from "vitest";
import v from "../fixtures/virus-levels.json";
import { freshnessFromAge, levelFromWval, type Pathogen } from "@/lib/levels";
import { weekStart } from "@/lib/dates";

describe("virus levels (fixtures/virus-levels.json)", () => {
  it("cutoff cases", () => {
    for (const c of v.cutoff_cases) expect(levelFromWval(c.pathogen as Pathogen, c.median_wval)).toBe(c.level);
  });
  it("week starts are Sundays", () => {
    for (const c of v.week_start_cases) expect(weekStart(c.date)).toBe(c.week_start);
  });
  it("freshness cases", () => {
    for (const c of v.freshness_cases) expect(freshnessFromAge(c.age_days)).toBe(c.freshness);
  });
  it("real rows: level matches median_wval", () => {
    for (const r of v.real_row_lookups) expect(levelFromWval(r.pathogen as Pathogen, r.median_wval)).toBe(r.level);
  });
});
