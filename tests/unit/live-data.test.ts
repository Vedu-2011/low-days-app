import { afterEach, describe, expect, it } from "vitest";
import { loadReadings } from "@/lib/data/readings";
import { loadMeta } from "@/lib/data/levelFiles";
import { addDays } from "@/lib/dates";
import { newestPublished } from "@/lib/plan/readings";
import { loadPlan } from "@/lib/plan/load";

const TODAY = addDays(loadMeta().asOf, 6);   // the Friday CDC publishes that week, so this keeps working after every refresh
const SF = { fips: "06075", state: "CA" };

afterEach(() => { delete process.env.LD_DATA; delete process.env.LD_TODAY; });

describe("live level files", () => {
  it("94110's county (San Francisco) has real CDC weeks matching meta.json", () => {
    const meta = loadMeta();
    const { readings, info } = loadReadings(SF.fips, SF.state, TODAY, false, "live");
    expect(info.mode).toBe("live");
    expect(info.sample).toBe(false);
    expect(info.asOf).toBe(meta.asOf);
    const banner = newestPublished(readings, TODAY);
    expect(banner.length).toBeGreaterThan(0);
    for (const r of banner) expect(r.week_start <= meta.newestWeekStart).toBe(true);
    expect(banner.some((r) => r.week_start === meta.newestWeekStart)).toBe(true);
  });
  it("never invents a reading for a week after the newest CDC week", () => {
    const { readings } = loadReadings(SF.fips, SF.state, TODAY, false, "live");
    const meta = loadMeta();
    expect(readings.every((r) => r.week_start <= meta.newestWeekStart)).toBe(true);
  });
  it("the plan page's demo ZIP shows a real CDC week in live mode", () => {
    process.env.LD_DATA = "live";
    process.env.LD_TODAY = TODAY;
    const plan = loadPlan({ d: addDays(TODAY, -4), z: "94110" });
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.info.sample).toBe(false);
    expect(plan.banner.some((r) => r.week_start === loadMeta().newestWeekStart)).toBe(true);
  });
  it("sample mode still works and is labelled SAMPLE", () => {
    process.env.LD_DATA = "sample";
    const r = loadReadings(SF.fips, SF.state, TODAY);
    expect(r.info.sample).toBe(true);
  });
});
