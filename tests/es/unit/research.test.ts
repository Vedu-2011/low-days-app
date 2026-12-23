import { describe, expect, it } from "vitest";
import { esResearch } from "@/lib/i18n/es-research";
import { parseRich, esDisplay } from "@/app/es/_components/Rich";
import { allNumbers, publishedFiles } from "@/app/research/_lib/numbers";

function strings(v: unknown): string[] {
  if (typeof v === "string") return [v];
  if (Array.isArray(v)) return v.flatMap(strings);
  if (v && typeof v === "object") return Object.values(v).flatMap(strings);
  return [];
}
const all = strings(esResearch);

describe("Spanish research strings: numbers come from numbers.json", () => {
  it("every {n:}, {r:} and {w:} token names a number that exists", () => {
    const bad: string[] = [];
    for (const s of all) for (const p of parseRich(s)) {
      if ("text" in p) continue;
      const ids = p.kind === "n" ? [p.id] : [`${p.id}.lo`, `${p.id}.hi`, ...(p.kind === "w" ? [p.id] : [])];
      for (const id of ids) if (!(id in allNumbers)) bad.push(id);
    }
    expect(bad).toEqual([]);
  });

  it("finds the same tokens a reader would see (parser round trip)", () => {
    const parts = parseRich("A {n:head.state.n} B {r:change.flu} C {w:head.state.unweighted} D");
    expect(parts).toEqual([
      { text: "A " }, { kind: "n", id: "head.state.n" }, { text: " B " }, { kind: "r", id: "change.flu" },
      { text: " C " }, { kind: "w", id: "head.state.unweighted" }, { text: " D" },
    ]);
  });

  it("no number from numbers.json is typed by hand: no decimals and no 1,000-style numbers outside tokens", () => {
    const bad: string[] = [];
    for (const s of all) {
      const text = parseRich(s).map((p) => ("text" in p ? p.text : "")).join("").replaceAll("CC BY-NC 4.0", "");
      for (const m of text.matchAll(/\d+[.,]\d+|\d{1,3}(?:,\d{3})+/g)) bad.push(`${m[0]} in: ${s.slice(0, 60)}`);
    }
    expect(bad).toEqual([]);
  });

  it("a malformed token cannot slip through as plain text", () => {
    const loose = all.filter((s) => /\{[^}]*\}/.test(parseRich(s).map((p) => ("text" in p ? p.text : "")).join("")));
    expect(loose).toEqual([]);
  });

  it("turns the one English word numbers.json prints into Spanish", () => {
    expect(esDisplay("$2.7 billion")).toBe("$2.7 mil millones");
    expect(esDisplay("54%")).toBe("54%");
  });

  it("keeps the caveats the English limits carry (stale Dec 11 checks, exact category, median vs any site, census not admissions)", () => {
    const r = esResearch.research;
    expect(r.l2).toMatch(/11 de diciembre/);
    expect(r.l2).toMatch(/misma ola nacional/);
    expect(r.l3).toMatch(/categoría exacta/);
    expect(r.l3).toMatch(/\{n:outlook\.clearlyWorse\}/);
    expect(r.lAgg).toMatch(/cualquier sitio del estado/);
    expect(r.lHosp).toMatch(/no ingresos nuevos/);
    expect(r.a2).toMatch(/remuestreando estados/);
    expect(r.sub).toMatch(/revisión de pares/);
  });
});

describe("Spanish data page", () => {
  it("has a Spanish line for every file published today", () => {
    const missing = publishedFiles.map((f) => f.name).filter((n) => !esResearch.data.files[n]);
    expect(missing).toEqual([]);
  });
  it("lists the five figures with Spanish text", () => {
    expect(esResearch.data.figures).toHaveLength(5);
    for (const [name, d] of esResearch.data.figures) { expect(name).toMatch(/\.png$/); expect(d.length).toBeGreaterThan(10); }
  });
});

describe("Spanish medical honesty on the research pages", () => {
  const text = all.join(" ");
  it("keeps the fever line and says it is not medical advice", () => {
    expect(text).toMatch(/\{n:m\.fever\}°F \(38°C\)/);
    expect(text).toMatch(/llamar a su médico de inmediato/);
    expect(esResearch.notMedical).toMatch(/no es consejo médico/);
  });
  it("never tells anyone to skip or delay treatment, and never forecasts", () => {
    expect(text).not.toMatch(/(posponga|pospon[eg]|se salte|salte la|deje de|suspenda|no vaya a (la )?quimio|cancele)/i);
    expect(esResearch.research.l3).toMatch(/No hace pronósticos/);
  });
  it("never says a native speaker or a nurse reviewed it", () => {
    expect(text).not.toMatch(/revisad[oa] por (un|una) (hablante|enfermera|profesional)/i);
  });
});
