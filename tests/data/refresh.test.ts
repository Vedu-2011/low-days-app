import { beforeEach, describe, expect, it } from "vitest";
import { spawn, spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const REPO = path.resolve(__dirname, "../..");
const SCRIPT = path.join(REPO, "scripts", "refresh-data.py");
const REAL_LEVELS = path.join(REPO, "public-data", "levels");

/** Dates are worked out from the real asOf so these tests keep working after every weekly refresh. */
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const AS_OF: string = JSON.parse(fs.readFileSync(path.join(REAL_LEVELS, "meta.json"), "utf8")).asOf;
const NEWER = addDays(AS_OF, 7);
const OLDER = addDays(AS_OF, -7);

let tmp = "";
const published = () => path.join(tmp, "published");
const staged = () => path.join(tmp, "staged");
const cache = () => path.join(tmp, "cache");
const raw = () => path.join(tmp, "raw");

function hashTree(dir: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const name of fs.readdirSync(dir).sort()) {
    out[name] = crypto.createHash("sha256").update(fs.readFileSync(path.join(dir, name))).digest("hex");
  }
  return out;
}
const readJson = (p: string) => JSON.parse(fs.readFileSync(p, "utf8"));
const writeJson = (p: string, v: unknown) => fs.writeFileSync(p, JSON.stringify(v, null, 1) + "\n");
const stateFiles = (dir: string) => fs.readdirSync(dir).filter((n) => /^[A-Z]{2}\.json$/.test(n));

/** Raw CDC levels file with one row whose week_end is `weekEnd` (the script re-reads this from disk). */
function writeRaw(weekEnd: string) {
  const dir = path.join(raw(), "atcp-73re");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "since-2025-10-01.jsonl"), JSON.stringify({ week_end: `${weekEnd}T00:00:00.000` }) + "\n" + JSON.stringify({ week_end: `${OLDER}T00:00:00.000` }) + "\n");
}

function run(...extra: string[]) {
  const r = spawnSync("python3", ["-I", SCRIPT, "--staged", staged(), "--published", published(), "--cache", cache(), "--raw-snapshot", raw(), ...extra], { encoding: "utf8" });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}

/** Same as run(), but does not block, so two can go at once. */
function runAsync(args: string[]) {
  return new Promise<{ code: number | null; out: string }>((resolve, reject) => {
    const p = spawn("python3", args);
    let out = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (out += d));
    p.on("error", reject);
    p.on("close", (code) => resolve({ code, out }));
  });
}

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ld-refresh-"));
  fs.cpSync(REAL_LEVELS, published(), { recursive: true });
  fs.cpSync(REAL_LEVELS, staged(), { recursive: true });
  writeRaw(readJson(path.join(REAL_LEVELS, "meta.json")).asOf);
});

describe("refresh: a good run", () => {
  it("publishes identical files again and again (same bytes out)", () => {
    const before = hashTree(published());
    expect(run().code).toBe(0);
    const once = hashTree(published());
    expect(once).toEqual(before);
    expect(run().code).toBe(0);
    expect(hashTree(published())).toEqual(once);
  });

  it("moves the old folder aside, never deletes it", () => {
    run();
    const parked = fs.readdirSync(path.join(cache(), "previous"));
    expect(parked.length).toBe(1);
    expect(hashTree(path.join(cache(), "previous", parked[0]))).toEqual(hashTree(REAL_LEVELS));
  });

  it("--check-only never touches the published folder", () => {
    const meta = readJson(path.join(staged(), "meta.json"));
    writeJson(path.join(staged(), "meta.json"), { ...meta, generatedAt: "2099-01-01T00:00:00" });
    const before = hashTree(published());
    const r = run("--check-only");
    expect(r.code).toBe(0);
    expect(r.out).toContain("CHECK ONLY");
    expect(hashTree(published())).toEqual(before);
  });

  it("a newer week is published and the old files are kept in previous/", () => {
    const meta = readJson(path.join(staged(), "meta.json"));
    writeJson(path.join(staged(), "meta.json"), { ...meta, asOf: NEWER, newestWeekStart: addDays(meta.newestWeekStart, 7) });
    writeRaw(NEWER);
    expect(run().code).toBe(0);
    expect(readJson(path.join(published(), "meta.json")).asOf).toBe(NEWER);
  });
});

describe("refresh: a broken run keeps the old files and writes a note", () => {
  const expectRefused = (r: { code: number | null; out: string }, reason: RegExp) => {
    expect(r.code).toBe(2);
    expect(r.out).toMatch(reason);
    const notes = fs.readdirSync(path.join(cache(), "refresh-notes"));
    expect(notes.some((n) => n.startsWith("REFUSED-"))).toBe(true);
  };

  it("refuses when more than 20% of the county files are missing", () => {
    const before = hashTree(published());
    const files = stateFiles(staged());
    for (const f of files.slice(0, Math.ceil(files.length * 0.4))) fs.renameSync(path.join(staged(), f), path.join(tmp, `gone-${f}`));
    expectRefused(run(), /county_series.* fell from/);
    expect(hashTree(published())).toEqual(before);
  });

  it("refuses when every county has only its newest row (rows dropped, series kept)", () => {
    const before = hashTree(published());
    for (const f of stateFiles(staged())) {
      const j = readJson(path.join(staged(), f));
      for (const c of Object.values<{ series: Record<string, unknown[]> }>(j.counties)) for (const k of Object.keys(c.series)) c.series[k] = c.series[k].slice(-1);
      writeJson(path.join(staged(), f), j);
    }
    expectRefused(run(), /county_series_rows fell from/);
    expect(hashTree(published())).toEqual(before);
  });

  it("refuses when the raw row count in meta fell by more than 20%", () => {
    const before = hashTree(published());
    const meta = readJson(path.join(staged(), "meta.json"));
    for (const d of Object.values<{ rows: number }>(meta.datasets)) d.rows = Math.floor(d.rows * 0.5);
    writeJson(path.join(staged(), "meta.json"), meta);
    expectRefused(run(), /raw rows of .* fell from/);
    expect(hashTree(published())).toEqual(before);
  });

  it("refuses when the newest CDC week goes backwards", () => {
    const before = hashTree(published());
    const meta = readJson(path.join(staged(), "meta.json"));
    writeJson(path.join(staged(), "meta.json"), { ...meta, asOf: OLDER, newestWeekStart: addDays(meta.newestWeekStart, -7) });
    writeRaw(OLDER);
    expectRefused(run(), /went backwards/);
    expect(hashTree(published())).toEqual(before);
  });

  it("refuses when asOf is not the newest week_end in the raw CDC file", () => {
    const before = hashTree(published());
    writeRaw(NEWER);
    expectRefused(run(), /not the newest week_end in the raw CDC file/);
    expect(hashTree(published())).toEqual(before);
  });

  it("refuses a level file that is cut off (not valid JSON)", () => {
    const before = hashTree(published());
    fs.writeFileSync(path.join(staged(), "CA.json"), fs.readFileSync(path.join(staged(), "CA.json"), "utf8").slice(0, 400));
    expectRefused(run(), /cannot read the level files/);
    expect(hashTree(published())).toEqual(before);
  });

  it("refuses when one big state file goes missing, even though the total barely moves", () => {
    const before = hashTree(published());
    const sizes = stateFiles(staged()).map((f) => [f, fs.statSync(path.join(staged(), f)).size] as const).sort((a, b) => b[1] - a[1]);
    fs.renameSync(path.join(staged(), sizes[sizes.length - 1][0]), path.join(tmp, "gone-small.json"));   // the smallest state: total drops <20%
    const r = run();
    expect(r.code).toBe(2);
    expect(r.out).toMatch(/rows for state|have no series in a state file/);
    expect(hashTree(published())).toEqual(before);
  });

  it("refuses when a county's newest week goes backwards", () => {
    const before = hashTree(published());
    const counties = readJson(path.join(staged(), "counties.json"));
    const fips = Object.keys(counties.counties)[0];
    for (const p of Object.values<{ latest_week_start: string }>(counties.counties[fips].pathogens)) p.latest_week_start = addDays(p.latest_week_start, -21);
    writeJson(path.join(staged(), "counties.json"), counties);
    expectRefused(run(), /counties' newest week went backwards/);
    expect(hashTree(published())).toEqual(before);
  });

  it("refuses when no raw snapshot is given (the asOf check cannot be skipped)", () => {
    const before = hashTree(published());
    const r = spawnSync("python3", ["-I", SCRIPT, "--staged", staged(), "--published", published(), "--cache", cache()], { encoding: "utf8" });
    expect(r.status).toBe(2);
    expect(`${r.stdout}${r.stderr}`).toMatch(/no raw snapshot/);
    expect(hashTree(published())).toEqual(before);
  });

  it("refuses when the raw CDC file is missing", () => {
    fs.rmSync(path.join(raw(), "atcp-73re"), { recursive: true });
    expectRefused(run(), /cannot read the raw CDC levels file/);
  });

  it("refuses an empty staged folder", () => {
    const before = hashTree(published());
    fs.rmSync(staged(), { recursive: true });
    fs.mkdirSync(staged());
    expectRefused(run(), /meta\.json is missing/);
    expect(hashTree(published())).toEqual(before);
  });
});

describe("refresh: publishing", () => {
  it("replaces a corrupt published folder with a good staged one", () => {
    fs.writeFileSync(path.join(published(), "meta.json"), "{ cut off");
    const r = run();
    expect(r.code).toBe(0);
    expect(r.out).toContain("unreadable and is replaced");
    expect(hashTree(published())).toEqual(hashTree(REAL_LEVELS));
  });

  it("leaves no half-copied folder next to the published one", () => {
    run();
    expect(fs.readdirSync(tmp).filter((n) => n.endsWith(".new"))).toEqual([]);
  });

  it("a second refresh while one is running is turned away", () => {
    fs.mkdirSync(cache(), { recursive: true });
    fs.writeFileSync(path.join(cache(), "refresh.lock"), "");
    const before = hashTree(published());
    const r = run();
    expect(r.code).toBe(1);
    expect(r.out).toContain("another refresh is running");
    expect(hashTree(published())).toEqual(before);
  });
});

describe("refresh: counties with a site", () => {
  it("a small change goes through but is written down with the county codes", () => {
    const counties = readJson(path.join(staged(), "counties.json"));
    const dropped = Object.keys(counties.counties).slice(0, 2);
    for (const f of dropped) delete counties.counties[f];
    writeJson(path.join(staged(), "counties.json"), counties);
    const r = run();
    expect(r.code).toBe(0);
    for (const fips of dropped) expect(r.out).toContain(fips);
    const notes = fs.readdirSync(path.join(cache(), "refresh-notes"));
    expect(notes.some((n) => n.startsWith("COUNTY-SITES-"))).toBe(true);
  });

  it("with the real files the count is unchanged and nothing is written down", () => {
    const r = run();
    expect(r.out).toContain("(unchanged)");
    expect(fs.existsSync(path.join(cache(), "refresh-notes"))).toBe(false);
  });
});

// The parts that ask CDC, with a fake CDC and a fake pipeline: nothing here uses the network.
describe("refresh: when to download", () => {
  const today = new Date();
  const TODAY = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const root = () => path.join(tmp, "root");
  const snapshotsNow = () => fs.readdirSync(path.join(root(), "raw", "snapshots")).sort();

  function addSnapshot(name: string, newest: string) {
    const dir = path.join(root(), "raw", "snapshots", name);
    fs.mkdirSync(dir, { recursive: true });
    writeJson(path.join(dir, "MANIFEST.json"), { datasets: { fake: { newest_date: newest } } });
  }
  const publishedFrom = (snapshot: string) => {
    const p = path.join(published(), "meta.json");
    writeJson(p, { ...readJson(p), snapshot });
  };
  /** Runs main() with CDC's newest date set to `remote`; "building" only prints which snapshot would be used. */
  function runOnline(remote: string) {
    const code = `
import importlib.util, json, os, sys
sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("refresh_data", ${JSON.stringify(SCRIPT)})
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
m.DATE_FIELDS = {"fake": "d"}
m.remote_newest = lambda ds: ${JSON.stringify(remote)}
def pull(script, name, raw):
    d = os.path.join(raw, "snapshots", name); os.makedirs(d)
    json.dump({"datasets": {"fake": {"newest_date": ${JSON.stringify(remote)}}}}, open(os.path.join(d, "MANIFEST.json"), "w"))
m.run_py = pull
m.build_staged = lambda pipeline, data, raw, name, work: print("BUILD " + name)
m.check_and_publish = lambda *a: (0, "done")
sys.exit(m.main(["--data-root", ${JSON.stringify(root())}, "--published", ${JSON.stringify(published())}, "--cache", ${JSON.stringify(cache())}]))`;
    const r = spawnSync("python3", ["-I", "-c", code], { encoding: "utf8" });
    return { code: r.status, out: `${r.stdout}${r.stderr}` };
  }

  it("a second run on the same day still asks CDC, and keeps the first pull", () => {
    addSnapshot(TODAY, AS_OF);
    publishedFrom(TODAY);
    const r = runOnline(NEWER);
    expect(r.out).toContain(`BUILD ${TODAY}-2`);
    expect(r.code).toBe(0);
    expect(snapshotsNow()).toEqual([TODAY, `${TODAY}-2`]);
  });

  it("nothing newer and already published: no download, no build", () => {
    addSnapshot("2026-01-02", AS_OF);
    publishedFrom("2026-01-02");
    const r = runOnline(AS_OF);
    expect(r.out).toContain("up to date");
    expect(r.out).not.toContain("BUILD");
    expect(snapshotsNow()).toEqual(["2026-01-02"]);
  });

  it("a pull that was never published is built without downloading again", () => {
    addSnapshot("2026-01-09", AS_OF);
    publishedFrom("2026-01-02");
    expect(runOnline(AS_OF).out).toContain("BUILD 2026-01-09");
    expect(snapshotsNow()).toEqual(["2026-01-09"]);
  });

  it("a pull that was refused is downloaded again, not reused", () => {
    addSnapshot("2026-01-09", AS_OF);
    publishedFrom("2026-01-02");
    fs.mkdirSync(path.join(cache(), "refresh-notes"), { recursive: true });
    fs.writeFileSync(path.join(cache(), "refresh-notes", "REFUSED-2026-01-09.md"), "refused\n");
    const r = runOnline(AS_OF);
    expect(r.out).toContain("was refused last time");
    expect(r.out).toContain(`BUILD ${TODAY}`);
    expect(snapshotsNow()).toEqual(["2026-01-09", TODAY].sort());
  });
});

// The real pipeline, twice, from the snapshot on disk: same snapshot in = same bytes out. Skipped where the data lane's files are not on this computer.
const DATA_ROOT = path.join(os.homedir(), "Hackathons", "_data", "codethecure");
const SNAPSHOTS = path.join(DATA_ROOT, "raw", "snapshots");
// The snapshot the published files came from, not the newest on disk: a --check-only pull can be newer than what is published.
const PUBLISHED_SNAPSHOT: string = JSON.parse(fs.readFileSync(path.join(REAL_LEVELS, "meta.json"), "utf8")).snapshot;
const haveSnapshot = fs.existsSync(path.join(SNAPSHOTS, PUBLISHED_SNAPSHOT, "MANIFEST.json"));

describe.skipIf(!haveSnapshot)("refresh: the full build is repeatable", () => {
  it("two builds from the same snapshot give byte-identical level files, equal to what is published now", async () => {
    // The two builds have their own cache folders, so they run side by side. The long limit is for a busy computer; it does not loosen what is checked.
    const build = async (i: number) => {
      const c = path.join(tmp, `full-cache-${i}`);
      const r = await runAsync(["-I", SCRIPT, "--offline", "--snapshot", PUBLISHED_SNAPSHOT, "--check-only", "--published", published(), "--cache", c]);
      expect(r.code, r.out).toBe(0);
      const runs = fs.readdirSync(path.join(c, "refresh")).flatMap((snap) => fs.readdirSync(path.join(c, "refresh", snap)).map((d) => path.join(c, "refresh", snap, d)));
      expect(runs.length).toBe(1);
      return hashTree(path.join(runs[0], "staged", "levels"));
    };
    const [first, second] = await Promise.all([build(1), build(2)]);
    expect(second).toEqual(first);
    expect(first).toEqual(hashTree(REAL_LEVELS));
  }, 900_000);
});
