import { afterEach, describe, expect, it, vi } from "vitest";
import { loadPlan } from "@/lib/plan/load";
import { readDrugText } from "@/lib/plan/drugs";
import { toReading } from "@/lib/plan/readings";
import { daysWithTail, laterRuns, lowCountRuns, lowRunsAfter, moreAfterTail, runRange } from "@/lib/plan/runs";
import { newestUsable, tooOldText } from "@/lib/plan/virusWords";
import { helperWeeks } from "@/lib/plan/helperTexts";
import { reminderDescription } from "@/lib/plan/reminders";
import { reminderDescriptionEs, runRangeEs } from "@/lib/plan/remindersEs";
import { makeShareFragment, openShareFragment } from "@/lib/share/link";
import { makeSharedPlan } from "@/lib/share/snapshot";
import { ui } from "@/lib/i18n/ui";
import { uiEs } from "@/app/es/_lib/strings";
import type { Level } from "@/lib/levels";
import { bannedHits } from "../banned-en";
import { reassuringEs } from "../es/_reassure";

// Fresh review of job ct1 110: "does anything suggest a safe day?"
const FMT = { week: (iso: string) => iso.slice(5), level: (l: string) => l };
function plan(params: Record<string, string>, today = "2026-12-23") {
  vi.stubEnv("LD_TODAY", today); vi.stubEnv("LD_DATA", "live");
  const p = loadPlan({ z: "94110", o: "no", ...params });
  if (!p.ok) throw new Error(p.error.toString());
  return p;
}
const parts = (params: Record<string, string>) => { const p = plan(params); return [p.days, p.ahead] as const; };
afterEach(() => vi.unstubAllEnvs());

describe("a virus reading over 14 days old", () => {
  const read = (level: Level, week: string) => toReading({ week_start: week, pathogen: "FluA", level, n_sites: 1 }, "county", "39081", "2026-12-23");
  it("never shows an old 'lower', shows the year, and still names an old High", () => {
    const old = tooOldText(read("Very Low", "2025-12-28"), ui.virus, FMT)!;
    expect(old).toContain("too old to use");
    expect(old).toContain("2025");
    expect(old).not.toMatch(/low/i);
    expect(tooOldText(read("Very High", "2026-11-22"), ui.virus, FMT)).toContain("Very High");
    expect(tooOldText(read("Very Low", "2025-12-28"), uiEs.virus, FMT)).not.toMatch(/baj/i);
  });
  it("a reading of 14 days or less is not 'too old', and the 'As of' date skips old ones", () => {
    expect(tooOldText(read("Low", "2026-12-06"), ui.virus, FMT)).toBeNull();
    expect(newestUsable([read("Low", "2025-12-28"), read("High", "2026-12-06")])).toBe("2026-12-12");
    expect(newestUsable([read("Low", "2025-12-28")])).toBeNull();
  });
});

describe("known low days are never dropped", () => {
  it("print sheet and shared view keep a run that crosses the end of the 3 weeks", () => {
    const p = plan({ d: "2027-01-02" });
    const low = daysWithTail(p.days, p.ahead).filter((d) => d.immune === "usual_low").map((d) => d.date);
    expect([low[0], low.at(-1), low.length]).toEqual(["2027-01-09", "2027-01-14", 6]);
    const shared = makeSharedPlan(daysWithTail(p.days, p.ahead), { sample: false, clinicLine: null, more: false });
    expect(shared.weeks.flatMap((w) => w.days).filter((d) => d.state === "low")).toHaveLength(6);
  });
  it("adds nothing when the plan ends on an unmarked day", () => {
    const p = plan({ d: "2026-12-15" });
    expect(daysWithTail(p.days, p.ahead)).toEqual(p.days);
  });
  it("a round after the 3 weeks is known, and has a reminder", () => {
    const p = plan({ d: "2026-12-15,2027-01-12" });
    expect(lowRunsAfter(p.days, p.ahead)).toEqual([{ start: "2027-01-19", end: "2027-01-24" }]);
    expect(lowCountRuns(p.days, p.ahead)).toHaveLength(2);
  });
  it("cisplatin: the later days are named even when the usual days are over", () => {
    const p = plan({ d: "2026-12-05", x: "cisplatin" }, "2026-12-18");
    expect(lowCountRuns(p.days, p.ahead)).toEqual([]);
    expect(laterRuns(p.days, p.ahead)).toEqual([{ start: "2026-12-23", end: "2026-12-28" }]);
  });
});

describe("chemo dates far ahead", () => {
  it("every accepted date gets its whole run, up to a year ahead", () => {
    expect(lowCountRuns(...parts({ d: "2027-04-02" }))).toEqual([{ start: "2027-04-09", end: "2027-04-14" }]);
    expect(lowCountRuns(...parts({ d: "2027-05-01" }))).toEqual([{ start: "2027-05-08", end: "2027-05-13" }]);
    expect(lowCountRuns(...parts({ d: "2027-12-20" }))).toEqual([{ start: "2027-12-27", end: "2028-01-01", showYear: true }]);
    expect(lowCountRuns(...parts({ d: "2026-12-19,2027-05-01" })).map((r) => r.end)).toEqual(["2026-12-31", "2027-05-13"]);
  });
  it("later platinum days and long care-team windows are whole too", () => {
    const [last] = laterRuns(...parts({ d: "2027-05-01", x: "carboplatin" })).slice(-1);
    expect(last).toEqual({ start: "2027-05-22", end: "2027-05-22" });
    expect(lowCountRuns(...parts({ d: "2027-05-01", w: "20-28" }))).toEqual([{ start: "2027-05-21", end: "2027-05-29" }]);
  });
});

describe("days months away carry their year (a mistyped year must not look like next week)", () => {
  it("in English, Spanish, the texts and the reminder, and only for far dates", () => {
    const p = plan({ d: "2027-12-20" });
    const runs = lowCountRuns(p.days, p.ahead);
    expect(runs.map(runRange)).toEqual(["Mon Dec 27 2027 – Sat Jan 1 2028"]);
    expect(runRangeEs(runs[0]!)).toMatch(/2027 – .*2028$/);
    expect(helperWeeks(runs)[0]!.texts.every((t) => t.body.includes("2027"))).toBe(true);
    const ctx = { days: [...p.days, ...p.ahead], banner: p.banner, doubt: null };
    for (const text of [reminderDescription(runs[0]!, ctx), reminderDescriptionEs(runs[0]!, ctx)]) expect(text).toMatch(/CDC .*2026/);
    const near = plan({ d: "2027-01-02" });
    expect(lowCountRuns(near.days, near.ahead).map(runRange)).toEqual(["Sat Jan 9 – Thu Jan 14"]);
  });
});

describe("a shared view says when more marked days come later", () => {
  it("yes for a run after the 3 weeks, no when every marked day is shown", () => {
    expect(moreAfterTail(...parts({ d: "2027-01-07" }))).toBe(true);
    expect(moreAfterTail(...parts({ d: "2027-01-02" }))).toBe(false); // crosses the end, all 6 days are shown
    expect(moreAfterTail(...parts({ d: "2026-12-19" }))).toBe(false);
    expect(moreAfterTail(...parts({ d: "2027-01-02,2027-01-23" }))).toBe(true);
  });
  it("the yes or no survives the link", async () => {
    const p = plan({ d: "2027-01-07" });
    for (const more of [true, false]) {
      const { fragment } = await makeShareFragment(makeSharedPlan(p.days, { sample: false, clinicLine: null, more }));
      expect(await openShareFragment(fragment)).toMatchObject({ status: "ok", plan: { more } });
    }
  });
});

describe("drug words", () => {
  it("reads cisplatinum and cis-platinum, but not two loose words", () => {
    for (const t of ["cisplatinum", "cis-platinum", "Cis-platin"]) expect(readDrugText(t).drug_names, t).toEqual(["cisplatin"]);
    expect(readDrugText("oxali platin").unmatched).not.toEqual([]);
  });
  it("reads the Spanish platinum names", () => {
    expect(readDrugText("cisplatino").drug_names).toEqual(["cisplatin"]);
    expect(readDrugText("Carboplatino, Oxaliplatino").drug_names).toEqual(["carboplatin", "oxaliplatin"]);
    expect(readDrugText("cisplatino").unmatched).toEqual([]);
  });
  it("7+3 is never dropped as an amount", () => {
    for (const t of ["7+3", "FOLFOX, 7+3", "7 + 3, Neulasta", "7+3 with midostaurin"]) expect(readDrugText(t).unmatched, t).toContain("7+3");
    expect(readDrugText("FOLFOX 85 mg, day 1").unmatched).toEqual([]);
  });
});

it("the new sentences do not read as an all-clear", () => {
  for (const t of [ui.plan.lowAfter("Jan 9"), ui.plan.laterDays("Jan 9"), ui.virus.tooOld("Jan 9", null), ui.share.more]) expect(bannedHits(t)).toEqual([]);
  for (const t of [uiEs.plan.lowAfter("9 ene"), uiEs.plan.laterDays("9 ene"), uiEs.virus.tooOld("9 ene", null), uiEs.share.more]) expect(reassuringEs(t)).toEqual([]);
});
