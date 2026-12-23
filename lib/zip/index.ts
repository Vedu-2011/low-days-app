import data from "@/public-data/zip-county.json";

export const ZIP_RE = /^\d{5}$/;
export interface CountyInfo { fips: string; county: string; state: string }
export type ZipResult = { ok: true; value: CountyInfo } | { ok: false; error: "bad_format" | "not_found" };

const table = data as unknown as { zips: Record<string, string>; counties: Record<string, [string, string]>; source: string };
export const ZIP_SOURCE = table.source;

/** ZIP (really a Census ZCTA) → the county with the most land inside it. Format is checked before any lookup. */
export function zipToCounty(zip: string): ZipResult {
  const z = zip.trim();
  if (!ZIP_RE.test(z)) return { ok: false, error: "bad_format" };
  const fips = table.zips[z];
  if (!fips) return { ok: false, error: "not_found" };
  const [county, state] = table.counties[fips] ?? ["", ""];
  return { ok: true, value: { fips, county, state } };
}
