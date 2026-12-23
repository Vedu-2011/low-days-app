import { describe, expect, it } from "vitest";
import { act } from "@/lib/i18n/actions";
import { actEs, claimWordsEs } from "@/lib/i18n/actions-es";

function paths(v: unknown, p = ""): string[] {
  if (typeof v === "function") return [`${p}()`];
  if (v && typeof v === "object" && !Array.isArray(v)) return Object.entries(v).flatMap(([k, x]) => paths(x, p ? `${p}.${k}` : k));
  return [p];
}
function leaves(v: unknown, p = ""): [string, unknown][] {
  if (typeof v === "function") return [[p, v]];
  if (v && typeof v === "object") return Object.entries(v).flatMap(([k, x]) => leaves(x, p ? `${p}.${k}` : k));
  return [[p, v]];
}
/** Calls a string function with sample arguments, so the Spanish and English versions can be compared. */
function sample(fn: unknown, path: string): string {
  const f = fn as (...a: never[]) => string;
  if (path.endsWith("lowDaysHave")) return (f as unknown as (a: number, b: number) => string)(8, 11);
  if (path.endsWith("done")) return (f as unknown as (n: number) => string)(3);
  return (f as unknown as (s: string) => string)("19 al 25 de dic.");
}
// Product names that read the same in both languages.
const NAMES_THAT_STAY = new Set(["manifest.name", "remind.googleLink"]);

describe("Spanish for the G2 'do it for me' strings (actions-es.ts)", () => {
  it("has exactly the keys and function shapes of the English file", () => {
    expect(paths(actEs).sort()).toEqual(paths(act).sort());
  });

  it("every Spanish line is filled in and differs from the English one (except the app name)", () => {
    const es = new Map(leaves(actEs));
    for (const [path, en] of leaves(act)) {
      const sp = es.get(path);
      expect(sp, path).toBeDefined();
      const a = typeof en === "function" ? sample(en, path) : String(en);
      const b = typeof sp === "function" ? sample(sp, path) : String(sp);
      expect(b.trim().length, path).toBeGreaterThan(0);
      if (!NAMES_THAT_STAY.has(path) && !/^Low Days$/.test(a)) expect(b, path).not.toBe(a);
    }
  });

  it("numbers and dates handed to a function come through (the care days range, day numbers, counts)", () => {
    expect(actEs.questions.lowDaysHave(8, 11)).toMatch(/\b8\b.*\b11\b/);
    expect(actEs.remind.done(1)).toMatch(/1 recordatorio/);
    expect(actEs.remind.done(3)).toMatch(/3 recordatorios/);
    const range = "19 al 25 de dic.";
    for (const f of [actEs.helpers.groceriesBody, actEs.helpers.ridesBody, actEs.helpers.stayAwayBody, actEs.questions.careDays, actEs.remind.marked, actEs.remind.googleLink, actEs.helpers.weekOf]) {
      expect(f(range)).toContain(range);
    }
    expect(actEs.hero.hospital("108,419")).toContain("108,419");
    expect(claimWordsEs(6)).toBe("6 de cada 10");
  });

  it("no English function words leak into the Spanish lines", () => {
    const LEAK = /\b(the|your|you|and|with|please|care team|this|that|from|are|is not)\b/i;
    const all = leaves(actEs).flatMap(([p, v]) => (typeof v === "function" ? [sample(v, p)] : [String(v)]));
    expect(all.filter((s) => LEAK.test(s))).toEqual([]);
  });

  it("keeps the safety lines: not medical advice, ask your care team, a heads-up not a prediction, no 'skip chemo' words", () => {
    expect(actEs.remind.notAdvice).toMatch(/no es consejo médico/);
    expect(actEs.questions.note).toMatch(/no es consejo médico/);
    expect(actEs.remind.ask).toMatch(/equipo de atención/);
    expect(actEs.hero.where).toMatch(/aviso, no una predicción/);
    const all = leaves(actEs).flatMap(([p, v]) => (typeof v === "function" ? [sample(v, p)] : [String(v)])).join("\n");
    expect(all).not.toMatch(/pospon|posterg|retras|demor|\bomit|salte la quimio|deje de ir|deje de tomar/i);
    expect(all).not.toMatch(/revisad[oa] por (un|una) (hablante|enfermer|médic|doctor)/i);
  });

  it("the helper texts carry no name, ZIP code or virus numbers", () => {
    const texts = [actEs.helpers.groceriesBody, actEs.helpers.ridesBody, actEs.helpers.stayAwayBody].map((f) => f("19 al 25 de dic."));
    for (const t of texts) expect(t).not.toMatch(/\b\d{5}\b|\bnivel\b|%/);
  });
});
