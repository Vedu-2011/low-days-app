import { describe, expect, it } from "vitest";
import { zipToCounty } from "@/lib/zip";

// County FIPS ↔ name checked against the Census 2020 Gazetteer counties file (official).
const CASES: [string, string, string, string][] = [
  ["94110", "06075", "San Francisco County", "CA"],
  ["10001", "36061", "New York County", "NY"],
  ["60601", "17031", "Cook County", "IL"],
  ["77002", "48201", "Harris County", "TX"],
  ["98101", "53033", "King County", "WA"],
];

describe("ZIP → county", () => {
  it.each(CASES)("%s → %s %s", (zip, fips, county, state) => {
    const r = zipToCounty(zip);
    expect(r).toEqual({ ok: true, value: { fips, county, state } });
  });
  it("rejects bad formats before lookup", () => {
    for (const z of ["9411", "941100", "abcde", ""]) expect(zipToCounty(z)).toEqual({ ok: false, error: "bad_format" });
  });
  it("says not found for a ZIP that does not exist", () => {
    expect(zipToCounty("00000")).toEqual({ ok: false, error: "not_found" });
  });
});
