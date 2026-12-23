import fs from "node:fs";
import path from "node:path";
import { parseCsvLine } from "./csv";

export interface OverlapStats { counties: number; meanOneCycle: number; rows: number }
let cached: OverlapStats | null = null;

/** The home-page headline number is READ from overlap.csv, never typed by hand (tests/unit/overlap.test.ts checks it against the data dictionary). */
export function overlapStats(): OverlapStats {
  if (cached) return cached;
  const lines = fs.readFileSync(path.join(process.cwd(), "public-data", "research", "overlap.csv"), "utf8").split("\n");
  const head = parseCsvLine(lines[0]);
  const [iC, iO] = [head.indexOf("county_fips"), head.indexOf("overlap_1_cycle")];
  const counties = new Set<string>();
  let sum = 0, n = 0;
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i]) continue;
    const c = parseCsvLine(lines[i]);
    counties.add(c[iC]); sum += Number(c[iO]); n++;
  }
  cached = { counties: counties.size, meanOneCycle: sum / n, rows: n };
  return cached;
}
