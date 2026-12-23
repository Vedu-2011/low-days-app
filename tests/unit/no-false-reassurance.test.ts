import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { en } from "@/lib/i18n/en";
import { ui } from "@/lib/i18n/ui";
import { act } from "@/lib/i18n/actions";
import { readerEn } from "@/lib/reader/strings";
import rules from "@/lib/rules/data/rules.json";
import { buildIcs, reminderDescription, reminderEvents } from "@/lib/plan/reminders";
import { helperWeeks } from "@/lib/plan/helperTexts";
import { careTeamQuestions } from "@/lib/plan/questions";
import { clinicLine } from "@/lib/plan/clinic";
import { LEVELS } from "@/lib/levels";
import { bannedHits } from "../banned-en";

// ---- every English string the app can show (expert feedback, Dec 22 2026) -----------------------------------------------
function leaves(v: unknown): string[] {
  if (typeof v === "string") return [v];
  if (typeof v === "function") return [samples(v as (...a: never[]) => unknown)];
  if (Array.isArray(v)) return v.flatMap(leaves);
  if (v && typeof v === "object") return Object.values(v).flatMap(leaves);
  return [];
}
/** String functions get a few sample arguments so their templates are checked too. */
function samples(f: (...a: never[]) => unknown): string {
  const g = f as unknown as (...a: unknown[]) => unknown;
  const outs: string[] = [];
  for (const args of [["Mon Dec 21 – Wed Dec 23"], [3], [8, 11], [1, 2], ["Sam"], ["https://example.org"], ["Dec 6", "Dec 9", 5], ["Very Low"], ["Low"], ["High"], ["cisplatin"]]) {
    try { const out = g(...args); if (typeof out === "string") outs.push(out); } catch { /* try the next sample */ }
  }
  return outs.join("\n");
}

const RUN = { start: "2026-12-21", end: "2026-12-23" };
const ROOT = path.resolve(__dirname, "../..");
const SOURCES: Record<string, string[]> = {
  en: leaves(en),
  ui: leaves(ui),
  act: leaves(act),
  readerEn: leaves(readerEn),
  "rules.json (text, decision, quote)": (rules as { rules?: unknown[] } | unknown[]) ? JSON.stringify(rules).match(/"(?:text|decision)":\s*"(?:[^"\\]|\\.)*"/g)?.map((m) => JSON.parse(`{${m}}`)).flatMap(Object.values).map(String) ?? [] : [],
  "reminder text": [reminderDescription(RUN)],
  "calendar file (.ics)": [buildIcs(reminderEvents([RUN], false), new Date("2026-12-18T12:00:00Z")).replace(/\r\n /g, "")],
  "helper texts": helperWeeks([RUN]).flatMap((w) => w.texts.map((t) => t.body)),
  "care team questions": careTeamQuestions([], { cycles: [], oxaliplatin: "unsure", careTeamWindow: null, drugs: [], county: { fips: "06075", county: "San Francisco County", state: "CA" }, demo: false } as never),
  "clinic line": [clinicLine([{ pathogen: "FluA", level: "High", freshness: "fresh", week_start: "2026-12-06", scope: "county", n_sites: 2 } as never], "the patient’s area") ?? ""],
  "level words": LEVELS.map((l) => ui.plan.levelWord(l)),
};

describe("English: no line tells someone a day is safe (expert feedback Dec 22)", () => {
  for (const [name, strings] of Object.entries(SOURCES)) {
    it(`${name} has no banned phrase`, () => {
      expect(strings.length).toBeGreaterThan(0);
      expect(strings.flatMap(bannedHits)).toEqual([]);
    });
  }

  it("the helper text for a ride no longer says 'No worries'", () => {
    const rides = helperWeeks([RUN])[0]!.texts.find((t) => t.id === "rides")!.body;
    expect(rides).not.toMatch(/worr/i);
    expect(rides).toContain("Thank you!");
  });

  it("an unmarked day says what it is, not that it is fine", () => {
    expect(en["day-none"]).toMatch(/^Not one of your usual low-count days on this calendar\./);
    expect(en["day-none"]).toMatch(/Serious infections can still happen on any day/);
    expect(ui.state.none).toBe("Not a usual low-count day");
    expect(ui.plan.quietRun("Dec 6", "Dec 9", 4)).toMatch(/not usual low-count days on this calendar \(4 days\)\. Serious infections can still happen\./);
    expect(ui.plan.none).toMatch(/not a promise/);
    expect(act.remind.none).toMatch(/not a promise/);
    expect(act.helpers.none).toMatch(/not a promise/);
  });

  it("Low and Very Low virus levels read 'lower', never a risk word", () => {
    expect(ui.plan.levelWord("Very Low")).toBe("lower (CDC: Very Low)");
    expect(ui.plan.levelWord("Low")).toBe("lower (CDC: Low)");
    for (const l of ["Moderate", "High", "Very High"]) expect(ui.plan.levelWord(l)).toBe(l);
    expect(ui.plan.lowerNote).toMatch(/can still catch a germ on any day/);
  });
});

describe("the always line", () => {
  const LINE = "Serious infections can happen on any day, not only the marked ones. Fever 100.4°F (38°C) or higher, chills, or feeling very unwell: call your care team now, day or night.";
  it("has the agreed words", () => { expect(en["always-line"]).toBe(LINE); });
  it("is in the reminder text and in the calendar file", () => {
    expect(reminderDescription(RUN)).toContain(LINE);
    const ics = buildIcs(reminderEvents([RUN], false), new Date("2026-12-18T12:00:00Z")).replace(/\r\n /g, "").replace(/\\n/g, "\n").replace(/\\,/g, ",").replace(/\\;/g, ";");
    expect(ics).toContain(LINE);
  });
  it("is in the plan, day, print, helper and question pages' source", () => {
    for (const f of ["app/plan/page.tsx", "app/day/[date]/page.tsx", "app/plan/print/page.tsx", "app/plan/helpers/page.tsx", "app/plan/questions/page.tsx", "components/share/HelperView.tsx", "components/FeverCard.tsx"]) {
      expect(fs.readFileSync(path.join(ROOT, f), "utf8"), f).toMatch(/AlwaysLine/);
    }
  });
});

describe("no green 'good' colour on any day or virus mark", () => {
  const css = fs.readFileSync(path.join(ROOT, "app/globals.css"), "utf8");
  const vars = Object.fromEntries([...css.matchAll(/--([a-z-]+):\s*(#[0-9A-Fa-f]{6})/g)].map((m) => [m[1]!, m[2]!]));
  function hue(hex: string): { h: number; s: number } {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    if (d === 0) return { h: 0, s: 0 };
    const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { h: (h * 60 + 360) % 360, s: d / (1 - Math.abs(max + min - 1)) };
  }
  const isGreen = (hex: string) => { const { h, s } = hue(hex); return s > 0.08 && h >= 75 && h <= 170; };
  it("every .s-* (day) and .c-* (chip) rule uses a non-green tint and ink", () => {
    const rules = [...css.matchAll(/(\.(?:s|c)-[a-z]+)[^{]*\{([^}]*)\}/g)];
    expect(rules.length).toBeGreaterThan(5);
    const bad: string[] = [];
    for (const m of rules) {
      for (const v of m[2]!.matchAll(/var\(--([a-z-]+)\)/g)) {
        const hex = vars[v[1]!];
        if (hex && isGreen(hex)) bad.push(`${m[1]} uses --${v[1]} ${hex}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
