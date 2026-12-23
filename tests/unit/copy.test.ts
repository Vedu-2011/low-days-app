import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { en } from "@/lib/i18n/en";
import { es } from "@/lib/i18n/es";
import { ui } from "@/lib/i18n/ui";
import { RULES } from "@/lib/rules";
import { ACTIONS } from "@/components/Actions";

const BANNED = [/will rise/i, /expected to/i, /forecast/i, /\bdelay/i, /postpone/i, /skip chemo/i];

function strings(v: unknown): string[] {
  if (typeof v === "string") return [v];
  if (typeof v === "function") return [];
  if (v && typeof v === "object") return Object.values(v).flatMap(strings);
  return [];
}

describe("copy gate", () => {
  it("en and es have the same keys", () => {
    expect(Object.keys(es).sort()).toEqual(Object.keys(en).sort());
  });
  it("en text has no banned words (except lines that say not to)", () => {
    const hits = strings(en).filter((s) => BANNED.some((b) => b.test(s)));
    // "Do not put off or skip chemo" style lines are the only allowed mention, and must say "not".
    expect(hits.filter((s) => !/\b(never|not|don't|do not)\b/i.test(s))).toEqual([]);
  });
  it("ui text has no banned words except the 'not a forecast' disclaimer", () => {
    const hits = strings(ui).filter((s) => BANNED.some((b) => b.test(s)) && !/not a forecast/i.test(s));
    expect(hits).toEqual([]);
  });
  it("fever line says call your care team now", () => {
    expect(en["fever-1"]).toMatch(/100\.4/);
    expect(en["fever-2"]).toMatch(/care team now/i);
  });
});

describe("rules have sources", () => {
  it("every rule has a source_url or an app decision", () => {
    for (const r of RULES) expect(Boolean(r.source_url) || Boolean(r.decision), r.id).toBe(true);
  });
  it("every action card maps to a real rule id", () => {
    const ids = new Set(RULES.map((r) => r.id));
    for (const a of ACTIONS) expect(ids.has(a.rule), a.rule).toBe(true);
  });
});

describe("research pack", () => {
  it("CSV row counts match the data dictionary", () => {
    const rows = (f: string) => fs.readFileSync(path.join(process.cwd(), "public-data/research", f), "utf8").trim().split("\n").length - 1;
    expect(rows("county_week.csv")).toBe(132938);
    expect(rows("state_week.csv")).toBe(9645);
    expect(rows("overlap.csv")).toBe(28368);
  });
});

describe("wording file matches the app", () => {
  const wording = fs.readFileSync(path.join(process.cwd(), "docs", "WORDING.md"), "utf8");
  const rows = [...wording.matchAll(/^\| ([a-z0-9]+(?:-[a-z0-9]+)*) \| (.+?) \|/gm)].filter((m) => m[1] !== "id");
  it("every id and sentence in docs/WORDING.md is in lib/i18n/en.ts, word for word", () => {
    expect(rows.length).toBeGreaterThan(40);
    for (const [, id, text] of rows) expect((en as Record<string, string>)[id!], id).toBe(text!.trim());
  });
  it("en.ts has no ids that are not in the wording file", () => {
    expect(Object.keys(en).sort()).toEqual(rows.map((m) => m[1]!).sort());
  });
});
