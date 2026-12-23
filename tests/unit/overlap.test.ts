import { describe, expect, it } from "vitest";
import { overlapStats } from "@/lib/data/overlap";

describe("headline number comes from the data (DATA-DICTIONARY.md: 788 counties, 28,368 rows, mean 60%)", () => {
  it("matches the data dictionary", () => {
    const s = overlapStats();
    expect(s.rows).toBe(28368);
    expect(s.counties).toBe(788);
    expect(Math.round(s.meanOneCycle * 100)).toBe(60);
  });
});
