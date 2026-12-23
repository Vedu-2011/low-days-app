import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { en } from "@/lib/i18n/en";
import { es } from "@/lib/i18n/es";
import { esResearch } from "@/lib/i18n/es-research";
import { actEs } from "@/lib/i18n/actions-es";
import { uiEs, xEs } from "@/app/es/_lib/strings";
import { RULE_ES, errorEs, whyTextEs } from "@/app/es/_lib/format";
import { flagLineEs, rejectMessageEs } from "@/lib/reader/flagsEs";
import { readerEn, readerEs } from "@/lib/reader/strings";
import { reminderDescriptionEs, reminderEventsEs } from "@/lib/plan/remindersEs";
import { reassuringEn, reassuringEs } from "../_reassure";

// ---- collect every Spanish string the app can show -------------------------------------------------------------------
function leaves(v: unknown): string[] {
  if (typeof v === "string") return [v];
  if (typeof v === "function") return [callWithSamples(v as (...a: never[]) => unknown)];
  if (Array.isArray(v)) return v.flatMap(leaves);
  if (v && typeof v === "object") return Object.values(v).flatMap(leaves);
  return [];
}
/** String functions get a few sample arguments (numbers and text) so their templates are checked too. */
function callWithSamples(f: (...a: never[]) => unknown): string {
  const g = f as unknown as (...a: unknown[]) => unknown;
  const tries: unknown[][] = [["lun 21 dic – mié 23 dic"], [3], [8, 11], [1, 2], ["Sam"], ["https://example.org"], ["108,419"], ["cisplatino"]];
  for (const args of tries) {
    try { const out = g(...args); if (typeof out === "string") return out; } catch { /* try the next sample */ }
  }
  return "";
}

const SPANISH_SOURCES: Record<string, unknown> = { es, uiEs, xEs, actEs, esResearch, readerEs, RULE_ES };
const ROOT = path.resolve(__dirname, "../../..");

describe("Spanish: no false reassurance (expert feedback Dec 22)", () => {
  for (const [name, source] of Object.entries(SPANISH_SOURCES)) {
    it(`${name} has no line that tells someone a day is safe`, () => {
      const hits = leaves(source).flatMap(reassuringEs);
      expect(hits).toEqual([]);
    });
  }

  it("reader review notes and reject messages in Spanish are clean", () => {
    const kinds = ["year_missing", "unreadable_drug", "not_a_calendar", "date_unsure", "ambiguous_format", "override_invalid", "ai_disagrees", "unsupported", "ai_unavailable", "something_new"];
    const lines = kinds.map((kind) => flagLineEs({ kind, detail: "x", dates: ["2026-12-14"] }));
    for (const m of Object.values(readerEn)) lines.push(rejectMessageEs(m, []));
    lines.push(rejectMessageEs(undefined, []));
    expect(lines.flatMap(reassuringEs)).toEqual([]);
  });

  it("plan error messages and rule explanations in Spanish are clean", () => {
    const errors = ["Please add at least one chemo date.", "A ZIP code has 5 numbers. Please check it.", "We can't find that ZIP code. Please check it.", "Please check your dates."].map((m) => errorEs(m, "x"));
    const rules = Object.keys(RULE_ES).map((id) => whyTextEs(id, null) ?? "");
    expect([...errors, ...rules].flatMap(reassuringEs)).toEqual([]);
  });

  it("the Spanish reminder text (the .ics body) is clean and carries the always line", () => {
    const run = { start: "2026-12-21", end: "2026-12-23" };
    const body = reminderDescriptionEs(run);
    expect(reassuringEs(body)).toEqual([]);
    expect(body).toContain(es["always-line"]);
    const [event] = reminderEventsEs([run], false);
    expect(event!.description).toContain(es["always-line"]);
    expect(event!.endExclusive).toBe("2026-12-24");
    expect(event!.title).toBe(actEs.remind.eventTitle);
    expect(reminderEventsEs([run], true)[0]!.title).toBe(actEs.remind.sampleTitle);
  });

  it("the detector itself catches the phrases it is there for", () => {
    for (const bad of ["Hoy es un día seguro.", "No se preocupe, todo bien.", "Su riesgo es bajo riesgo esta semana.", "Puede estar tranquilo.", "No hay problema.", "Hoy está a salvo.", "Usted está bien hoy.", "No hay nada marcado; hoy es un día seguro.", "Es poco probable que pase algo.", "No es grave."]) {
      expect(reassuringEs(bad), bad).not.toEqual([]);
    }
    for (const good of [es["day-none"], "No estoy seguro(a)", "Esto no quiere decir que esté a salvo."]) {
      expect(reassuringEs(good), good).toEqual([]);
    }
  });
});

describe("the Spanish always line", () => {
  const line = es["always-line"];
  it("says any day, 100.4°F (38°C), chills, feeling very unwell, call now, day or night", () => {
    expect(line).toMatch(/cualquier día/);
    expect(line).toMatch(/no solo los días marcados/);
    expect(line).toContain("100.4°F (38°C)");
    expect(line).toMatch(/escalofríos/);
    expect(line).toMatch(/se siente muy mal/);
    expect(line).toMatch(/Llame ya a su equipo de atención/);
    expect(line).toMatch(/de día o de noche/);
  });
  it("matches the English line's facts (same numbers, same ids)", () => {
    expect(en["always-line"]).toMatch(/100\.4°F \(38°C\)/);
    const nums = (s: string) => (s.match(/\d+(?:\.\d+)?/g) ?? []).sort();
    expect(nums(line)).toEqual(nums(en["always-line"]));
  });
  it("en.ts and es.ts have the same ids (key-set equality)", () => {
    expect(Object.keys(es).sort()).toEqual(Object.keys(en).sort());
    expect(Object.keys(es)).toContain("always-line");
  });
  it("the empty-plan lines no longer read as an all-clear", () => {
    expect(uiEs.plan.none).toMatch(/no es una promesa/);
    expect(actEs.remind.none).toMatch(/cualquier día/);
  });
  it("a Spanish helper message no longer says 'no te preocupes'", () => {
    expect(actEs.helpers.ridesBody("x")).not.toMatch(/preocup/i);
  });
  it("a virus level label names the level only (no 'safe', no 'risk')", () => {
    expect(xEs.levels.Low).toBe("Bajo");
    expect(xEs.levels["Very Low"]).toBe("Muy bajo");
    for (const v of Object.values(xEs.levels)) expect(v).not.toMatch(/riesgo|seguro|salvo/i);
  });
  it("the helper empty-plan line is not an all-clear", () => {
    expect(actEs.helpers.none).toMatch(/cualquier día/);
  });
});

describe("English reader messages (the reader's own words, both languages checked)", () => {
  it("readerEn has no reassurance", () => {
    expect(Object.values(readerEn).flatMap(reassuringEn)).toEqual([]);
  });
  it("no string literal in lib/reader/*.ts (not vendor) is reassuring", () => {
    const dir = path.join(ROOT, "lib/reader");
    const files = fs.readdirSync(dir).filter((f) => f.endsWith(".ts"));
    const hits: string[] = [];
    for (const f of files) {
      const src = fs.readFileSync(path.join(dir, f), "utf8");
      for (const m of src.matchAll(/"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)) {
        const text = m[1] ?? m[2] ?? "";
        for (const h of reassuringEn(text)) hits.push(`${f}: ${h}`);
      }
    }
    expect(hits).toEqual([]);
  });
});
