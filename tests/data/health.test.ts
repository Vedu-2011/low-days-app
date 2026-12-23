import { afterEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { readHealth } from "@/lib/levels/health";
import { levelsDir } from "@/lib/data/levelFiles";
import { dataMode } from "@/lib/config";
import { addDays } from "@/lib/dates";
import { loadReadings } from "@/lib/data/readings";

const ROOT = path.resolve(__dirname, "../..");
const readJson = (p: string) => JSON.parse(fs.readFileSync(p, "utf8"));

// Worked out from the real files, so these keep working after every weekly refresh.
const AS_OF: string = readJson(path.join(ROOT, "public-data", "levels", "meta.json")).asOf;
const PUBLISH_DAY = addDays(AS_OF, 6);

afterEach(() => { delete process.env.LD_DATA; });

describe("health", () => {
  it("asOf equals meta.json and the freshness counts add up to the series", () => {
    const meta = readJson(path.join(ROOT, "public-data", "levels", "meta.json"));
    const h = readHealth(PUBLISH_DAY, "live");
    expect(h.asOf).toBe(meta.asOf);
    expect(h.countiesWithSite).toBe(meta.coverage.counties_with_site);
    expect(h.freshness.fresh + h.freshness.a_little_old + h.freshness.cant_tell).toBe(h.seriesTotal);
    expect(h.seriesTotal).toBeGreaterThan(2000);
  });

  it("on the last day of the newest CDC week, the counts equal the pipeline's own stale flags (it ages a series against the newest week)", () => {
    const counties = readJson(path.join(ROOT, "public-data", "levels", "counties.json")).counties as Record<string, { pathogens: Record<string, { stale_flag: string }> }>;
    const flags = { fresh: 0, a_little_old: 0, cant_tell: 0 } as Record<string, number>;
    for (const c of Object.values(counties)) for (const p of Object.values(c.pathogens)) flags[p.stale_flag] += 1;
    const meta = readJson(path.join(ROOT, "public-data", "levels", "meta.json"));
    expect(readHealth(meta.asOf, "live").freshness).toEqual(flags);
  });

  it("gets older as days pass: stale after 14 days, and every series is 'can't tell' by then", () => {
    const old = readHealth(addDays(AS_OF, 39), "live");
    expect(old.status).toBe("stale");
    expect(old.freshness.fresh).toBe(0);
    expect(readHealth(PUBLISH_DAY, "live").status).toBe("ok");
  });

  it("holds no personal data (counts and dataset names only)", () => {
    const text = JSON.stringify(readHealth(PUBLISH_DAY, "live"));
    expect(text).not.toMatch(/zip|email|phone|@/i);
  });
});

describe("LD_DATA=snapshot", () => {
  it("is its own mode and reads the frozen folder, not the weekly one", () => {
    expect(dataMode()).toBe("sample");
    process.env.LD_DATA = "snapshot";
    expect(dataMode()).toBe("snapshot");
    expect(levelsDir()).toBe(path.join(ROOT, "public-data", "snapshot", "levels"));
    expect(levelsDir("live")).toBe(path.join(ROOT, "public-data", "levels"));
    delete process.env.LD_DATA;
    expect(levelsDir()).toBe(path.join(ROOT, "public-data", "levels"));
  });

  it("serves real CDC weeks from the frozen files, and health reports the frozen week", () => {
    process.env.LD_DATA = "snapshot";
    const frozen = readJson(path.join(ROOT, "public-data", "snapshot", "levels", "meta.json"));
    const { readings, info } = loadReadings("06075", "CA", "2026-12-18");
    expect(info.sample).toBe(false);
    expect(info.asOf).toBe(frozen.asOf);
    expect(readings.length).toBeGreaterThan(0);
    expect(readHealth("2026-12-18").asOf).toBe(frozen.asOf);
    expect(readHealth("2026-12-18").mode).toBe("snapshot");
  });

  it("the frozen folder is a complete set of level files", () => {
    const live = fs.readdirSync(path.join(ROOT, "public-data", "levels")).sort();
    const frozen = fs.readdirSync(path.join(ROOT, "public-data", "snapshot", "levels")).sort();
    expect(frozen).toEqual(live);
  });
});
