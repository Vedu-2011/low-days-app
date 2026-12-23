import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { en } from "@/lib/i18n/en";
import { es } from "@/lib/i18n/es";
import { ui } from "@/lib/i18n/ui";
import { uiEs, xEs } from "@/app/es/_lib/strings";
import { errorEs, whyTextEs, dayLabelEs } from "@/app/es/_lib/format";
import { flagLineEs, rejectMessageEs } from "@/lib/reader/flagsEs";
import { dayLabel } from "@/lib/plan/labels";
import type { DayRisk } from "@/lib/schema";
import { readerEn, readerEs } from "@/lib/reader/strings";

// The planner's wording files live outside git. Tests that need them skip (and say so) when they are not there.
const RULES_DIR = process.env.LD_RULES_DIR ?? path.join(os.homedir(), "Hackathons/_data/codethecure/rules");
const haveWording = fs.existsSync(path.join(RULES_DIR, "WORDING.md")) && fs.existsSync(path.join(RULES_DIR, "WORDING-ES.md"));
function ids(file: string): string[] {
  return fs.readFileSync(path.join(RULES_DIR, file), "utf8").split("\n")
    .map((l) => /^\| ([a-z0-9]+(?:-[a-z0-9]+)*) \| /.exec(l)?.[1]).filter((x): x is string => !!x && x !== "id");
}

function strings(v: unknown): string[] {
  if (typeof v === "string") return [v];
  if (Array.isArray(v)) return v.flatMap(strings);
  if (v && typeof v === "object") return Object.values(v).flatMap(strings);
  return [];
}
function paths(v: unknown, p = ""): string[] {
  if (typeof v === "function") return [`${p}()`];
  if (v && typeof v === "object" && !Array.isArray(v)) return Object.entries(v).flatMap(([k, x]) => paths(x, p ? `${p}.${k}` : k));
  return [p];
}
const nums = (s: string) => (s.match(/\d+(?:\.\d+)?/g) ?? []).sort();

// Words that must not appear in either language unless the same line says "not / never".
const BANNED_ES = [/pronóstic/i, /predic/i, /se espera que/i, /aumentará/i, /subirá/i, /pospon/i, /posterg/i, /retras/i, /demor/i, /\bomit/i, /saltar(se)? la quimio/i, /salte la quimio/i, /deje de (ir|tomar)/i];
const NEGATED = /\b(no|nunca|ni)\b/i;

describe("Spanish wording audit", () => {
  it("en.ts and es.ts have exactly the same ids", () => {
    expect(Object.keys(es).sort()).toEqual(Object.keys(en).sort());
  });
  it.skipIf(!haveWording)("en.ts / es.ts ids equal the ids in WORDING.md / WORDING-ES.md", () => {
    expect(Object.keys(en).sort()).toEqual([...new Set(ids("WORDING.md"))].sort());
    expect(Object.keys(es).sort()).toEqual([...new Set(ids("WORDING-ES.md"))].sort());
  });
  it("every Spanish line is filled in and differs from the English one", () => {
    for (const k of Object.keys(en) as (keyof typeof en)[]) {
      expect(es[k].trim().length, k).toBeGreaterThan(10);
      if (k !== "foot") expect(es[k], k).not.toBe(en[k]);
    }
  });
  it("numbers, 100.4°F and 38°C are the same in both languages", () => {
    const diffs: string[] = [];
    for (const k of Object.keys(en) as (keyof typeof en)[]) {
      if (JSON.stringify(nums(en[k])) !== JSON.stringify(nums(es[k]))) diffs.push(`${k}: en ${nums(en[k])} vs es ${nums(es[k])}`);
    }
    // day-chemo/ov-* keep placeholders; any real difference must be explained below (none expected).
    expect(diffs).toEqual([]);
  });
  it("fever lines name 100.4°F AND 38°C and say call now", () => {
    for (const k of ["fever-1", "act-fever", "foot"] as const) {
      expect(es[k], k).toMatch(/100\.4\s?°F/);
      expect(es[k], k).toMatch(/38\s?°C/);
    }
    expect(es["fever-2"]).toMatch(/llame ya/i);
    expect(es["fever-2"]).toMatch(/noche/i);
    expect(es["act-fever"]).toMatch(/llame ya/i);
    expect(es.foot).toMatch(/llame de inmediato/i);
    expect(en["fever-1"]).toMatch(/100\.4/);
  });
  it("no forecast or put-off-treatment words in Spanish (except lines that say no/nunca)", () => {
    const all = [...strings(es), ...strings(uiEs), ...strings(xEs), ...strings(readerEs)];
    const hits = all.filter((s) => BANNED_ES.some((b) => b.test(s)) && !NEGATED.test(s));
    expect(hits).toEqual([]);
  });
  it("the only banned-word lines are the 'do not' lines", () => {
    const all = strings(es).filter((s) => BANNED_ES.some((b) => b.test(s)));
    expect(all.length).toBeLessThanOrEqual(2);
    for (const s of all) expect(s).toMatch(/\bNo\b|\bno\b/);
  });
  it("English banned words are still absent from the English strings (same gate in both languages)", () => {
    const B = [/will rise/i, /expected to/i, /forecast/i, /\bdelay/i, /postpone/i, /skip chemo/i];
    const hits = [...strings(en), ...strings(readerEn)].filter((s) => B.some((b) => b.test(s)) && !/\b(never|not|don't|do not)\b/i.test(s));
    expect(hits).toEqual([]);
  });
  it("no English function words leak into the Spanish strings", () => {
    const LEAK = /\b(the|your|you|and|with|please|chemo day|care team|this|that|from|are)\b/i;
    // The one-line note for clinic staff is English on purpose (the clinic reads it, not the patient). Those pieces are exempt.
    const clinicEnglish = new Set<string>(Object.values(ui.clinic));
    const all = [...strings(es), ...strings(uiEs), ...strings(xEs), ...strings(readerEs)].filter((s) => !clinicEnglish.has(s));
    expect(all.filter((s) => LEAK.test(s))).toEqual([]);
  });
  it("never claims a native-speaker or nurse review that did not happen", () => {
    const all = [...strings(es), ...strings(uiEs), ...strings(xEs)].join("\n");
    expect(all).not.toMatch(/revisad[oa] por (un|una) (hablante|enfermer|médic|doctor)/i);
    expect(xEs.reviewNote).toMatch(/todavía no/);
  });
  it("uiEs has exactly the keys (and function shapes) of ui", () => {
    expect(paths(uiEs).sort()).toEqual(paths(ui).sort());
  });
  it("every uiEs value is filled in", () => {
    for (const s of strings(uiEs)) expect(s.trim().length).toBeGreaterThan(0);
    expect(uiEs.plan.title("Sam")).toContain("Sam");
    expect(uiEs.day.dayN(3)).toContain("3");
  });
  it("reader strings: es has the same ids as en", () => {
    expect(Object.keys(readerEs).sort()).toEqual(Object.keys(readerEn).sort());
  });
  it("photo privacy line is exact about what happens (sent once to an AI reader, not saved)", () => {
    expect(readerEs["rd-priv-1"] + readerEs["rd-priv-2"] + readerEs["rd-priv-3"]).toMatch(/Claude/);
    expect(readerEs["rd-priv-1"] + readerEs["rd-priv-2"]).toMatch(/no la guardamos|no se guarda|no guardamos/i);
  });
});

describe("Spanish helpers", () => {
  it("plan errors never come back in English", () => {
    const known = [
      "Please add at least one chemo date.", "“2026-13-45” is not a real date. Please check it.", "A ZIP code has 5 numbers. Please check it.",
      "We can't find that ZIP code. Please check it.", "Please answer the oxaliplatin question.",
      "The first day must come before the last day. Please check your numbers.", "That date is more than 60 days ago. Please check it.",
      "That date is more than a year away. Please check it.", "Please check your dates.", "Something unexpected in English",
    ];
    for (const m of known) {
      const out = errorEs(m, xEs.errorGeneric);
      expect(out, m).not.toMatch(/\b(Please|check|date|ZIP|the)\b/);
    }
    expect(errorEs("“2026-13-45” is not a real date. Please check it.", "x")).toContain("2026-13-45");
  });
  it("why-text for the rules the engine attaches is Spanish", () => {
    for (const id of ["nadir-cdc", "platinum-later-cisplatin", "platinum-later-carboplatin", "cold-window", "virus-weekly"]) {
      expect(whyTextEs(id, null), id).toBeTruthy();
    }
    expect(whyTextEs("override-care-team", { from_day: 5, to_day: 9 })).toContain("5");
    expect(whyTextEs("no-such-rule", null)).toBeNull();
  });
  it("the reader's date errors and review notes never come back in English", () => {
    const msgs = [
      "I can't read that date. Please type it like 2026-12-15.",
      "That date is not on the calendar. Please check it.",
      "That date is too long ago. Please check the year.",
      "That date is more than a year away. Please check the year.",
    ];
    for (const m of msgs) {
      const out = errorEs(m, "generic");
      expect(out, m).not.toBe("generic");
      expect(out, m).not.toMatch(/\b(Please|check|date|the)\b/);
    }
    for (const kind of ["year_missing", "unreadable_drug", "not_a_calendar", "date_unsure", "unsupported", "ambiguous_format", "override_invalid", "ai_disagrees", "ai_unavailable", "growth_shot", "something_new"]) {
      expect(flagLineEs({ kind, detail: "Please check the English text." }), kind).not.toMatch(/\b(Please|check|the)\b/);
    }
    expect(flagLineEs({ kind: "date_unsure", detail: "x", dates: ["2026-12-15"] })).toContain("2026-12-15");
  });
  it("a reader reject message maps to its Spanish twin; unknown English never leaks", () => {
    expect(rejectMessageEs(readerEn["rd-err-size"], [])).toBe(readerEs["rd-err-size"]);
    expect(rejectMessageEs(readerEn["rd-err-busy"], [])).toBe(readerEs["rd-err-busy"]);
    expect(rejectMessageEs("Some new English sentence.", [])).toBe(readerEs["rd-err-notcal"]);
    expect(rejectMessageEs(undefined, [{ kind: "not_a_calendar", detail: "That is too much text." }])).not.toMatch(/\b(That|text)\b/);
  });
  it("a chemo day keeps its label and carries the 'also' mark in both languages", () => {
    const base = { date: "2026-12-21", dayIndex: 0, immune: "usual_low", cold: false, virus: {}, state: "chemo", extraCare: true, flags: [], why: [], windowSource: "usual", isChemoDay: true } as unknown as DayRisk;
    expect(dayLabel(base)).toBe(`${ui.state.chemo} · ${ui.state.extra_care}`);
    expect(dayLabelEs(base)).toBe(`${uiEs.state.chemo} · ${uiEs.state.extra_care}`);
    const low = { ...base, extraCare: false } as DayRisk;
    expect(dayLabelEs(low)).toBe(`${uiEs.state.chemo} · ${uiEs.state.low}`);
    expect(dayLabelEs({ ...low, immune: "other" } as DayRisk)).toBe(uiEs.state.chemo);
  });
});
