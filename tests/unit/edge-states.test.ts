import { describe, expect, it } from "vitest";
import { buildDays } from "@/lib/rules";
import type { Cycle } from "@/lib/rules";
import { prefillFrom, startErrorHref } from "@/lib/plan/echo";
import { shownDayIndex } from "@/lib/plan/labels";
import { chunkQuiet } from "@/lib/plan/summary";
import { loadPlan } from "@/lib/plan/load";

const cyc = (d: string, drugs = ["oxaliplatin"]): Cycle => ({ infusion_date: d, drug_names: drugs, confidence: "sure", source: "typed" });

describe("a wrong ZIP does not wipe the form (R3 edge state: no ZIP match)", () => {
  it("sends back every typed field, cleaned", () => {
    const href = startErrorHref("/start", "We can't find that ZIP code.", { d1: "2026-12-08", d2: "2026-12-29", z: "12345", x: "FOLFOX", o: "yes", w: "5-9" });
    const q = new URL(href, "http://x").searchParams;
    expect(href.startsWith("/start?error=")).toBe(true);
    expect([q.get("d1"), q.get("d2"), q.get("z"), q.get("x"), q.get("o"), q.get("w")]).toEqual(["2026-12-08", "2026-12-29", "12345", "FOLFOX", "yes", "5-9"]);
  });
  it("splits a comma list of dates (links made by the plan page) into the three date boxes", () => {
    expect(prefillFrom({ d: "2026-12-01, 2026-12-08,2026-12-12,2026-12-20" })).toMatchObject({ d1: "2026-12-01", d2: "2026-12-08", d3: "2026-12-12" });
  });
  it("drops anything that is not the right shape (no scripts, no long text, no odd radio values)", () => {
    const p = prefillFrom({ d1: "<script>", z: "9a4b1x1099", x: "y".repeat(500), o: "maybe", w: "5-9;drop" });
    expect(p).toEqual({ d1: "", d2: "", d3: "", x: "y".repeat(120), z: "94110", o: "unsure", w: "5-9" });
  });
  it("loadPlan failure carries the way back, English and Spanish", () => {
    const r = loadPlan({ d: "2026-12-08", z: "12345" });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.startHref).toContain("/start?error=");
      expect(r.startHref).toContain("z=12345");
      expect(r.esStartHref.startsWith("/es/start?")).toBe(true);
    }
  });
});

describe("three overlapping chemo dates: the Day number never leaves the window the page explains", () => {
  const cycles = [cyc("2026-12-01"), cyc("2026-12-08"), cyc("2026-12-12")];
  const days = buildDays(cycles, [], { today: "2026-12-18", from: "2026-12-01", to: "2026-12-30", oxaliplatin: "yes" });
  const at = (d: string) => days.find((x) => x.date === d)!;

  it("Dec 18 is low because of the Dec 8 chemo (day 10), not 'day 6' of the Dec 12 chemo", () => {
    expect(at("2026-12-18").dayIndex).toBe(6);
    expect(at("2026-12-18").lowSince).toBe("2026-12-08");
    expect(shownDayIndex(at("2026-12-18"))).toBe(10);
  });
  it("every low day shows a Day number inside the usual 7 to 12", () => {
    for (const d of days.filter((x) => x.immune === "usual_low" && !x.isChemoDay)) {
      const n = shownDayIndex(d)!;
      expect(n, d.date).toBeGreaterThanOrEqual(7);
      expect(n, d.date).toBeLessThanOrEqual(12);
    }
  });
  it("a chemo day says day 0, even inside an older window", () => {
    expect(shownDayIndex(at("2026-12-12"))).toBe(0);
  });
  it("with one cycle nothing changes", () => {
    const one = buildDays([cyc("2026-12-08")], [], { today: "2026-12-18", from: "2026-12-08", to: "2026-12-30", oxaliplatin: "no" });
    for (const d of one) expect(shownDayIndex(d)).toBe(d.dayIndex);
  });
});

describe("long runs of unmarked days fold into one row", () => {
  const mk = (date: string, state: string) => ({ date, state }) as unknown as Parameters<typeof chunkQuiet>[0][number];
  it("folds 4 or more quiet days in a row, keeps shorter runs and today as normal rows", () => {
    const days = [mk("2026-12-20", "low"), mk("2026-12-21", "none"), mk("2026-12-22", "none"), mk("2026-12-23", "none"), mk("2026-12-24", "none"), mk("2026-12-25", "low"), mk("2026-12-26", "none"), mk("2026-12-27", "none")];
    const out = chunkQuiet(days, "2026-12-20");
    expect(out.map((c) => c.kind)).toEqual(["day", "quiet", "day", "day", "day"]);
    expect(out[1]!.kind === "quiet" && out[1]!.days.length).toBe(4);
    const withToday = chunkQuiet(days, "2026-12-22");
    expect(withToday.some((c) => c.kind === "quiet")).toBe(false);
  });
  it("never loses or reorders a day", () => {
    const days = Array.from({ length: 10 }, (_, i) => mk(`2026-12-${String(10 + i).padStart(2, "0")}`, "none"));
    const flat = chunkQuiet(days, "2026-01-01").flatMap((c) => (c.kind === "quiet" ? c.days : [c.day]));
    expect(flat.map((d) => d.date)).toEqual(days.map((d) => d.date));
  });
});

describe("echo keeps a spaced care-team window whole", () => {
  it("'10 - 12' comes back as '10 - 12', not cut short", () => {
    expect(prefillFrom({ w: "10 - 12" }).w).toBe("10 - 12");
  });
});
