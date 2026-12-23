import { describe, expect, it } from "vitest";
import numbersJson from "../../public-data/research/numbers.json";
import { WVAL_CUTOFFS } from "../../lib/levels";

const n = numbersJson.numbers as unknown as Record<string, { value: number; display: string }>;

describe("cutoffs printed on /research equal the ones the app uses", () => {
  for (const [virus, [, , high, vhigh]] of Object.entries(WVAL_CUTOFFS) as [string, readonly number[]][]) {
    it(`${virus} High and Very High`, () => {
      expect(n[`cut.${virus}.high`].value).toBe(high);
      expect(n[`cut.${virus}.vhigh`].value).toBe(vhigh);
    });
  }
});

describe("R3 numbers that the pages lean on", () => {
  it("per-virus rows stay inside their own 95% interval", () => {
    for (const lvl of ["state", "county"]) {
      for (const k of ["COVID", "RSV", "covrsv", "any3"]) {
        const v = n[`h3.${lvl}.${k}`].value;
        expect(n[`h3.${lvl}.${k}.lo`].value).toBeLessThanOrEqual(v);
        expect(n[`h3.${lvl}.${k}.hi`].value).toBeGreaterThanOrEqual(v);
      }
    }
  });
  it("any of the three is at least as high as any single virus", () => {
    for (const lvl of ["state", "county"]) {
      expect(n[`h3.${lvl}.any3`].value).toBeGreaterThanOrEqual(n[`h3.${lvl}.covrsv`].value);
      expect(n[`h3.${lvl}.covrsv`].value).toBeGreaterThanOrEqual(Math.max(n[`h3.${lvl}.COVID`].value, n[`h3.${lvl}.RSV`].value));
    }
  });
  it("the RSV floor share is the two counts divided", () => {
    expect(Math.round((n["rsv.floor.n"].value / n["rsv.floor.all"].value) * 100)).toBe(n["rsv.floor.pct"].value);
  });
  it("the replication range is the lowest and highest winter at state level", () => {
    const s = ["2023-24", "2024-25", "2025-26"].map((w) => n[`rep.${w}.state`].value);
    expect(n["rep.range.lo"].value).toBe(Math.min(...s));
    expect(n["rep.range.hi"].value).toBe(Math.max(...s));
  });
});
