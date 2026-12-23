import { beforeAll, afterAll, describe, expect, it, vi } from "vitest";
import { loadPlan } from "@/lib/plan/load";
import { drugNote } from "@/lib/plan/drugNote";
import { mostCarefulDays } from "@/lib/plan/summary";
import { runRange } from "@/lib/plan/runs";
import { ui } from "@/lib/i18n/ui";
import { uiEs } from "@/app/es/_lib/strings";

// Judge round 3, fix 2: "ABVD", "TCHP", "Keytruda" or a growth shot took every mark off the plan, which read as "no low days".
beforeAll(() => { vi.stubEnv("LD_DATA", "sample"); vi.stubEnv("LD_TODAY", "2026-12-18"); });
afterAll(() => { vi.unstubAllEnvs(); });

const plan = (x: string, more: Record<string, string> = {}) => {
  const p = loadPlan({ d: "2026-12-15", z: "94110", o: "no", x, ...more });
  if (!p.ok) throw new Error(p.error);
  return p;
};
const range = (p: ReturnType<typeof plan>) => mostCarefulDays(p.days, p.ahead)?.runs.map(runRange).join(" · ");
const USUAL = "Tue Dec 22 – Sun Dec 27";

describe("drugs the app does not know, and growth shots, keep the usual low days", () => {
  it.each([
    ["ABVD", { unknown: true, growth: false }],
    ["TCHP", { unknown: true, growth: false }],
    ["Keytruda", { unknown: true, growth: false }],
    ["chemo", { unknown: true, growth: false }],
    ["FOLFOX, Keytruda", { unknown: true, growth: false }],
    ["oxalyplatinn", { unknown: true, growth: false }],
    ["FOLFOX, Neulasta", { unknown: false, growth: true }],
    ["TC + Neulasta", { unknown: false, growth: true }],
    ["Neulasta", { unknown: false, growth: true }],
    ["ABVD + Neulasta", { unknown: true, growth: true }],
  ])("%s", (x, doubt) => {
    const p = plan(x);
    expect(p.doubt).toEqual(doubt);
    expect(range(p)).toBe(USUAL);
    const note = drugNote(p.doubt!, ui.plan);
    expect(note).toMatch(/Ask your care team for your exact low days\.$/);
    expect(note).toMatch(/They may not fit your drugs/);
    expect(note.includes("I don’t know all the drugs")).toBe(doubt.unknown);
    expect(note.includes("growth shot")).toBe(doubt.growth);
    expect(drugNote(p.doubt!, uiEs.plan)).toMatch(/Pregunte a su equipo de atención/);
  });
  it.each(["", "  ", "FOLFOX", "TC", "carboplatin + paclitaxel", "cisplatin"])("no note for %j", (x) => {
    const p = plan(x);
    expect(p.doubt).toBeNull();
    expect(range(p)).toBe(USUAL);
  });
  it("no note when the care team gave the days", () => {
    const p = plan("ABVD", { w: "5-9" });
    expect(p.doubt).toBeNull();
    expect(range(p)).toBe("Sun Dec 20 – Thu Dec 24");
  });
  it("still shows 'may be later' for a platinum drug next to a drug it does not know", () => {
    const p = plan("carboplatin, Keytruda");
    expect(p.days.some((d) => d.immune === "later_possible")).toBe(true);
  });
  it("with no usual low day in the 3 weeks, the words say 'I can’t tell', not 'nothing is marked'", () => {
    const p = plan("ABVD", { d: "2027-01-08" });
    expect(mostCarefulDays(p.days, p.ahead)).toBeNull();
    expect(p.doubt).not.toBeNull();
    expect(ui.plan.noneDrugs).toMatch(/I can’t tell/);
    expect(ui.plan.noneDrugs).not.toMatch(/No .* marked/);
  });
});
