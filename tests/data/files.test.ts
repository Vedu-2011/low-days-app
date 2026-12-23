import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import numbersJson from "../../public-data/research/numbers.json";

const DIR = path.resolve(__dirname, "../../public-data/research");
const read = (n: string) => fs.readFileSync(path.join(DIR, n));
const dictionary = read("DATA-DICTIONARY.md").toString("utf8");
const dataRows = (n: string) => read(n).toString("utf8").split(/\r?\n/).filter((l) => l.trim()).length - 1;

describe("published files match the data dictionary", () => {
  // The dictionary headings say "name.csv (132,938 rows, ...)". Every claim must equal the file.
  const claims: [string, number][] = [];
  for (const line of dictionary.split(/\r?\n/).filter((l) => l.startsWith("## "))) {
    for (const m of line.matchAll(/(\S+\.csv)\s*\(([\d,]+) rows/g)) claims.push([m[1], Number(m[2].replace(/,/g, ""))]);
  }
  it("finds the row claims it should", () => {
    expect(claims.map(([f]) => f).sort()).toEqual(expect.arrayContaining(["county_week.csv", "state_week.csv", "overlap.csv", "coverage_gaps.csv"]));
  });
  for (const [file, rows] of claims) {
    it(`${file} has ${rows} data rows`, () => expect(dataRows(file)).toBe(rows));
  }
  it("the data.* numbers equal the same files", () => {
    const n = numbersJson.numbers as unknown as Record<string, { value: number }>;
    expect(n["data.county.rows"].value).toBe(dataRows("county_week.csv"));
    expect(n["data.state.rows"].value).toBe(dataRows("state_week.csv"));
    expect(n["data.overlap.rows"].value).toBe(dataRows("overlap.csv"));
  });
});

describe("numbers.json", () => {
  const numbers = numbersJson.numbers as unknown as Record<string, { value: number; display: string; source: string; where: string }>;
  it("gives every number a source file and a place in it", () => {
    for (const [id, e] of Object.entries(numbers)) {
      expect(e.source, id).toBeTruthy();
      expect(e.where, id).toBeTruthy();
      expect(Number.isFinite(e.value), id).toBe(true);
      expect(typeof e.display, id).toBe("string");
      expect(e.display.length, id).toBeGreaterThan(0);
    }
  });
  it("lists files whose bytes, rows and checksum match the disk", () => {
    for (const f of numbersJson.files) {
      if (f.name === "numbers.json") continue; // cannot hash itself
      const buf = read(f.name);
      expect(f.bytes, f.name).toBe(buf.length);
      expect(f.sha256, f.name).toBe(crypto.createHash("sha256").update(buf).digest("hex"));
      if (f.rows !== null) expect(dataRows(f.name), f.name).toBe(f.rows);
    }
  });
  it("is covered by CHECKSUMS.txt", () => {
    const sums = new Map(read("CHECKSUMS.txt").toString("utf8").split(/\r?\n/).filter(Boolean).map((l) => { const [h, n] = l.split(/\s+/); return [n.replace(/^\*/, ""), h]; }));
    for (const f of numbersJson.files) {
      if (f.name === "numbers.json" || f.name === "CHECKSUMS.txt") continue;
      expect(sums.get(f.name), f.name).toBe(crypto.createHash("sha256").update(read(f.name)).digest("hex"));
    }
  });
});
