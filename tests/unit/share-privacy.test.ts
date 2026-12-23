import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { loadPlan } from "@/lib/plan/load";
import { clinicLine, areaWords } from "@/lib/plan/clinic";
import { makeSharedPlan, isSharedPlan } from "@/lib/share/snapshot";
import { makeShareFragment, openShareFragment } from "@/lib/share/link";
import { ui } from "@/lib/i18n/ui";

const ZIP = "94110";
const CHEMO_DATE = "2026-12-14";

beforeAll(() => { process.env.LD_DATA = "sample"; process.env.LD_TODAY = "2026-12-18"; });
afterAll(() => { delete process.env.LD_DATA; delete process.env.LD_TODAY; });

async function share() {
  const plan = loadPlan({ d: CHEMO_DATE, z: ZIP });
  if (!plan.ok) throw new Error(plan.error);
  const line = clinicLine(plan.banner, ui.clinic.patientArea);
  const snapshot = makeSharedPlan(plan.days, { sample: plan.info.sample, clinicLine: line, more: false });
  const { fragment, expiresAt } = await makeShareFragment(snapshot);
  return { plan, snapshot, fragment, expiresAt, url: `/p#${fragment}` };
}

const MONTHS = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i;

describe("what a share link holds", () => {
  it("the address has no ZIP, county number, date or month in plain words, and no query string", async () => {
    const { url, plan } = await share();
    expect(plan.input.zip).toBe(ZIP); // the plan really did use that ZIP
    expect(url).toMatch(/^\/p#1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
    expect(url).not.toContain(ZIP);
    expect(url).not.toContain(plan.input.county.fips);
    expect(url).not.toMatch(/\d{4}-\d{2}-\d{2}/);
    expect(url).not.toMatch(/\?/);
  });
  it("what is locked inside has only the allowed fields, and no ZIP, county, calendar date, month name, phone or name", async () => {
    const { snapshot, plan } = await share();
    const raw = JSON.stringify(snapshot);
    expect(raw).not.toContain(ZIP);
    expect(raw).not.toContain(plan.input.county.county);
    expect(raw).not.toMatch(/\d{4}-\d{2}-\d{2}/);
    expect(raw).not.toMatch(/\b\d{5}\b/);
    expect(raw).not.toMatch(MONTHS);
    expect(raw).not.toMatch(/query|zip|fips|phone|photo|name/i);
    expect(Object.keys(snapshot).sort()).toEqual(["clinicLine", "more", "sample", "weeks"]);
    for (const w of snapshot.weeks) for (const d of w.days) expect(Object.keys(d).sort()).toEqual(["also", "state", "weekday"]);
  });
  it("a helper's browser gets the same plan back from the link alone", async () => {
    const { snapshot, fragment, expiresAt } = await share();
    const r = await openShareFragment(`#${fragment}`);
    expect(r.status).toBe("ok");
    if (r.status === "ok") { expect(r.plan).toEqual(snapshot); expect(r.expiresAt).toBe(expiresAt); }
  });
  it("the SMS text has only the friendly line and the link", () => {
    expect(ui.share.textBody("https://x.test/p#1.abc.def")).toBe("Here is my Low Days plan: https://x.test/p#1.abc.def");
  });
  it("the on-screen words say how long it lasts and how to stop sooner, and never promise a switch that does not exist", () => {
    const note = ui.share.expiryNote("January 17, 2027");
    expect(note).toBe("Anyone with this link can see it until it expires on January 17, 2027. To stop sooner, make a new plan and don’t send the old link.");
    expect(JSON.stringify(ui.share)).not.toMatch(/Stop sharing|sharing is off|erased|keeps only/i);
  });
});

describe("snapshot shape check", () => {
  it("rejects a bad shape from disk", () => {
    expect(isSharedPlan(null)).toBe(false);
    expect(isSharedPlan({ weeks: [], sample: false, more: false, clinicLine: null })).toBe(false);
    expect(isSharedPlan({ weeks: [{ days: [{ weekday: 9, state: "low", also: null }] }], sample: false, more: false, clinicLine: null })).toBe(false);
    expect(isSharedPlan({ weeks: [{ days: [{ weekday: 1, state: "nope", also: null }] }], sample: false, more: false, clinicLine: null })).toBe(false);
    expect(isSharedPlan({ weeks: [{ days: [{ weekday: 1, state: "low", also: null }] }], sample: false, more: false, clinicLine: null })).toBe(true);
  });
  it("keeps one entry per plan day, grouped by Sunday-start week", async () => {
    const { plan } = await share();
    const snap = makeSharedPlan(plan.days, { sample: true, clinicLine: null, more: false });
    expect(snap.weeks.reduce((n, w) => n + w.days.length, 0)).toBe(plan.days.length);
    expect(snap.weeks.length).toBe(plan.weeks.length);
  });
});

describe("clinic line", () => {
  it("is one line with a virus, a level, the area, and the three actions", async () => {
    const { plan } = await share();
    const line = clinicLine(plan.banner, "Test County, CA");
    expect(line).toBe("Flu is high in Test County, CA at the last CDC report. Remind patients on chemo: mask in public, skip crowds, call at 100.4°F (38°C).");
    expect(line).not.toMatch(/delay|skip chemo|\d{4}-\d{2}/i);
  });
  it("says nothing when no virus is high, and nothing when the reading is can't-tell", async () => {
    const { plan } = await share();
    expect(clinicLine(plan.banner.map((r) => ({ ...r, level: "Low" as const })), "X")).toBeNull();
    expect(clinicLine(plan.banner.map((r) => ({ ...r, freshness: "cant_tell" as const })), "X")).toBeNull();
    expect(clinicLine([], "X")).toBeNull();
  });
  it("a little-old reading says 'in the latest CDC report', not 'this week'", async () => {
    const { plan } = await share();
    const line = clinicLine(plan.banner.map((r) => ({ ...r, freshness: "a_little_old" as const })), "X", () => "CDC week of Dec 6");
    expect(line).toContain("in the latest CDC report (CDC week of Dec 6)");
    expect(line).not.toContain("this week");
  });
  it("a fresh reading says 'at the last CDC report' with the week in brackets, never 'this week'", async () => {
    const { plan } = await share();
    const line = clinicLine(plan.banner, "X", () => "week of Dec 6");
    expect(line).toContain("at the last CDC report (week of Dec 6)");
    expect(line).not.toContain("this week");
  });
  it("joins several high viruses with commas and a final 'and'", async () => {
    const { plan } = await share();
    const three = plan.banner.map((r, i) => ({ ...r, level: i === 1 ? ("High" as const) : ("Very High" as const) }));
    expect(clinicLine(three, "CA")).toMatch(/^Flu is very high, COVID is high and RSV is very high in CA at the last CDC report\./);
  });
  it("names the county only when every high reading is county level", async () => {
    const { plan } = await share();
    expect(areaWords(plan.banner, "Test County", "CA")).toBe("Test County, CA");
    expect(areaWords(plan.banner.map((r) => ({ ...r, fallbackFrom: "county" as const })), "Test County", "CA")).toBe("CA");
  });
});
