import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { rigor, WINDOW_IDS } from "@/lib/i18n/rigor";
import { parseRich } from "@/app/es/_components/Rich";
import { allNumbers } from "@/app/research/_lib/numbers";
import { bannedHits } from "../banned-en";
import { reassuringEs } from "../es/_reassure";
import { isForecastFree, strayNumbers } from "./helpers";

const DIR = path.resolve(__dirname, "../../public-data/research");
const csv = (f: string) => {
  const [head, ...rows] = fs.readFileSync(path.join(DIR, f), "utf8").trim().split(/\r?\n/).map((l) => l.split(","));
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])) as Record<string, string>);
};
function strings(v: unknown): string[] {
  if (typeof v === "string") return [v];
  if (v && typeof v === "object") return Object.values(v).flatMap(strings);
  return [];
}
/** What a reader sees between the numbers. */
const words = (s: string) => parseRich(s).map((p) => ("text" in p ? p.text : " ")).join("");
const ids = (s: string) => parseRich(s).flatMap((p) => ("text" in p ? [] : p.kind === "n" ? [p.id] : [...(p.kind === "w" ? [p.id] : []), `${p.id}.lo`, `${p.id}.hi`]));
const pct = (x: string) => Math.round(Number(x) * 100);
const val = (id: string) => { expect(allNumbers[id], id).toBeDefined(); return allNumbers[id].value; };

describe("rigor text", () => {
  it("every number token exists, and no digit is typed by hand", () => {
    for (const s of [...strings(rigor.en), ...strings(rigor.es)]) {
      for (const id of ids(s)) expect(allNumbers[id], id).toBeDefined();
      expect(words(s), "broken token").not.toMatch(/[{}]/);
      expect(strayNumbers(words(s)), s).toEqual([]);
    }
  });
  it("English and Spanish say the same numbers in every line", () => {
    const en = strings(rigor.en), es = strings(rigor.es);
    expect(es.length).toBe(en.length);
    en.forEach((s, i) => expect(ids(es[i]).sort(), s).toEqual(ids(s).sort()));
  });
  it("never reassures, never forecasts, always says I", () => {
    for (const s of strings(rigor.en)) { expect(bannedHits(words(s)), s).toEqual([]); expect(words(s)).not.toMatch(/\b(we|our)\b/i); }
    expect(isForecastFree(strings(rigor.en).map(words).join(" "))).toEqual([]);
    for (const s of strings(rigor.es)) {
      expect(reassuringEs(words(s)), s).toEqual([]);
      for (const m of words(s).matchAll(/pron[oó]stic|predic|predec/gi)) expect(words(s).slice(Math.max(0, m.index - 20), m.index), s).toMatch(/\bno\b/i);
    }
  });
  it("the 'does NOT show' box names patient outcomes, areas not people, made-up dates and the fever line", () => {
    const en = rigor.en.not.items.map((i) => `${i.b} ${i.t}`).join(" "), es = rigor.es.not.items.map((i) => `${i.b} ${i.t}`).join(" ");
    for (const re of [/no patient records/, /ecological fallacy/, /start date is made up/, /call your care team now/, /not a forecast/]) expect(en).toMatch(re);
    for (const re of [/No tuve datos de pacientes/, /falacia ecológica/, /inventadas/, /llame a su equipo de atención ahora/, /no un pronóstico/]) expect(es).toMatch(re);
  });
});

describe("rigor numbers equal the published tables", () => {
  const sens = csv("sensitivity.csv");
  const short: Record<string, string> = { saturdays: "sat", "mon-fri": "wk" };
  const of = (w: string, winter: string, level: string, kind: string) => sens.find((r) => r.window_id === w && r.winter === winter && r.level === level && r.start_days === kind)!;

  it("every range, both levels, both kinds of start day: share, 95% ends and can't-tell", () => {
    let n = 0;
    for (const w of WINDOW_IDS) for (const level of ["state", "county"]) for (const kind of Object.keys(short)) {
      const r = of(w, "2025-26", level, kind), id = `sens.${w}.2025-26.${level}.${short[kind]}`;
      expect([val(id), val(`${id}.lo`), val(`${id}.hi`)], id).toEqual([pct(r.share_hit), pct(r.ci95_low), pct(r.ci95_high)]);
      // Published to one decimal, so allow half of the last digit.
      expect(Math.abs(val(`${id}.ct`) - Number(r.share_cant_tell) * 100), id).toBeLessThanOrEqual(0.0501);
      expect(`${val(`win.${w}.lo`)}-${val(`win.${w}.hi`)}`).toBe(r.window_days.replace(/^(\d+)$/, "$1-$1"));
      n++;
    }
    expect(n).toBe(28);
  });
  it("four infusions in a row: share, range and can't-tell match cycles.csv, and the share matches the older table", () => {
    const rows = csv("cycles.csv"), old = csv("replication.csv");
    expect(rows).toHaveLength(12);
    for (const r of rows) {
      const id = `cyc.${r.winter}.${r.level}.${r.schedule_cycles}`;
      expect([val(id), val(`${id}.lo`), val(`${id}.hi`)], id).toEqual([pct(r.share_hit), pct(r.ci95_low), pct(r.ci95_high)]);
      expect(Math.abs(val(`${id}.ct`) - Number(r.share_cant_tell) * 100), id).toBeLessThan(0.051);
      const o = old.find((x) => x.season === r.winter && x.level === r.level && x.schedule_cycles === r.schedule_cycles)!;
      expect(Math.abs(Number(r.share_hit) - Number(o.mean_share)), id).toBeLessThan(0.0002);
    }
    for (const level of ["state", "county"]) {
      const ct = rows.filter((r) => r.level === level).map((r) => Number(r.share_cant_tell) * 100);
      expect(Math.abs(val(`cyc.ct.${level}.lo`) - Math.min(...ct))).toBeLessThan(0.051);
      expect(Math.abs(val(`cyc.ct.${level}.hi`) - Math.max(...ct))).toBeLessThan(0.051);
    }
  });
  it("the replay's days 7–12 Saturday rows agree with the replication table for all three winters", () => {
    for (const w of ["2023-24", "2024-25", "2025-26"]) for (const level of ["state", "county"]) {
      expect(val(`sens.default.${w}.${level}.sat`), w).toBe(val(`rep.${w}.${level}`));
      expect(val(`sens.n.${w}.${level}`), w).toBe(val(`rep.${w}.${level}.n`));
    }
  });
  it("with Saturday doses, days 6–14 and 7–12 touch the same weeks (the page says so)", () => {
    for (const level of ["state", "county"]) expect(of("wide", "2025-26", level, "saturdays").share_hit).toBe(of("default", "2025-26", level, "saturdays").share_hit);
  });
  it("the lowest weekday result is the one-day range (the page says so)", () => {
    for (const level of ["state", "county"]) {
      const v = WINDOW_IDS.map((w) => ({ w, x: Number(of(w, "2025-26", level, "mon-fri").share_hit) })).sort((a, b) => a.x - b.x);
      expect(v[0].w).toBe("carboplatin-single");
      expect(val(`sens.range.${level}.wk.lo`)).toBe(Math.round(v[0].x * 100));
      expect(val(`sens.range.${level}.wk.hi`)).toBe(Math.round(v[v.length - 1].x * 100));
    }
  });
  it("older winters: every cell in a row is for the same places, and both winters came out higher (the page says so)", () => {
    const rows = csv("held_out.csv").filter((x) => x.start_days === "saturdays");
    expect(rows.map((r) => `${r.held_out_winter} ${r.level}`).sort()).toEqual(["2023-24 county", "2023-24 state", "2024-25 county", "2024-25 state"]);
    for (const r of rows) {
      const id = `held.${r.held_out_winter}.${r.level}`;
      expect([val(`${id}.old`), val(`${id}.old.lo`), val(`${id}.old.hi`)], id).toEqual([pct(r.share_held_out), pct(r.held_out_ci95_low), pct(r.held_out_ci95_high)]);
      expect([val(`${id}.new`), val(`${id}.new.lo`), val(`${id}.new.hi`)], id).toEqual([pct(r.share_compared), pct(r.compared_ci95_low), pct(r.compared_ci95_high)]);
      expect([val(`${id}.diff`), val(`${id}.diff.lo`), val(`${id}.diff.hi`), val(`${id}.n`)]).toEqual([pct(r.difference), pct(r.ci95_low), pct(r.ci95_high), Number(r.n_places_in_both)]);
      expect(Number(r.share_held_out) - Number(r.share_compared)).toBeCloseTo(Number(r.difference), 3);
      expect(Number(r.ci95_low), "text says the size did not hold").toBeGreaterThan(0);
    }
    for (const l of ["state", "county"]) expect(val(`held.2023-24.${l}.diff`), "text says 2023–24 was further off").toBeGreaterThan(val(`held.2024-25.${l}.diff`));
  });
  it("with weekday doses, days 7–12 and 8–12 match, and the chart's can't-tell range is for weekdays only (the page says so)", () => {
    for (const level of ["state", "county"]) {
      expect(of("narrow", "2025-26", level, "mon-fri").share_hit).toBe(of("default", "2025-26", level, "mon-fri").share_hit);
      const ct = WINDOW_IDS.map((w) => Number(of(w, "2025-26", level, "mon-fri").share_cant_tell) * 100);
      expect(Math.abs(val(`sens.ct.${level}.wk.lo`) - Math.min(...ct))).toBeLessThan(0.051);
      expect(Math.abs(val(`sens.ct.${level}.wk.hi`) - Math.max(...ct))).toBeLessThan(0.051);
    }
  });
  it("says the older winters are held out from my choices, not from CDC's", () => {
    expect(rigor.en.held.cdc).toMatch(/not from CDC’s.*include winter 2024–25/);
    expect(rigor.es.held.cdc).toMatch(/no de las del CDC.*incluyen el invierno 2024–25/);
    for (const s of strings(rigor.en)) expect(s, "CDC used that winter").not.toMatch(/never seen|never looked/i);
  });
  it("the ceiling is hit plus can't tell, and the stand-in test says how much of the country it covers", () => {
    for (const level of ["state", "county"]) {
      const r = of("default", "2025-26", level, "saturdays");
      expect(val(`sens.ceiling.${level}`)).toBe(Math.round((Number(r.share_hit) + Number(r.share_cant_tell)) * 100));
    }
    const [a] = csv("accuracy_coverage.csv");
    expect([val("fb.state.people"), val("fb.state.counties")]).toEqual([pct(a.share_people_in_graded_counties), Number(a.counties_graded)]);
    expect(val("fb.state.ungraded")).toBeCloseTo((1 - Number(a.county_weeks_graded) / Number(a.county_weeks_with_reading)) * 100, 1);
  });
});
