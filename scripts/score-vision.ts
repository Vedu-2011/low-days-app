/* Runs the AI photo/PDF reader for real on the image and PDF test files and saves what came back.
 * Run: ANTHROPIC_API_KEY=... npx jiti scripts/score-vision.ts [--force] [--only 26,27]
 * Then: npx jiti scripts/score-reader.ts   (builds tests/reader/SCORE.md from this file and the text reader)
 *
 * The key is only read from the process env by name. It is never printed, never written to a file.
 * Resumable: a file already in vision-results.json is skipped unless --force. Stops before the spend passes the cap. */
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { readCalendar } from "../lib/reader/readCalendar";
import { READER_MODEL, API_KEY_ENV } from "../lib/reader/model";
import { sniffMediaType } from "../lib/reader/sniff";
import { addDays } from "../lib/reader/rulesApi";
import type { ReaderResult } from "../lib/reader/types";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../tests/reader/test-schedules");
const OUT = resolve(HERE, "../tests/reader/vision-results.json");
const REALTODAY = "2026-12-18";

/** USD per million tokens for READER_MODEL (Claude Sonnet 5.5 list price, the claude-api skill's table, cached 2026-11-03). */
export const PRICE_PER_MTOK = { input: 2, output: 10 };
const CAP_USD = 5;
/** Stop starting new files once the spend plus one worst-case file would pass this. A file is ~2k in + up to 2k out tokens. */
const WORST_CASE_FILE_USD = (4000 * PRICE_PER_MTOK.input + 2000 * PRICE_PER_MTOK.output) / 1e6;

export interface VisionRow {
  file: string;
  today: string;
  status: ReaderResult["status"];
  cycles: { infusion_date: string; drug_names: string[] }[];
  flags: { kind: string; severity: string; dates?: string[] }[];
  rejectedDates: number;
  method: ReaderResult["method"];
  inputTokens: number;
  outputTokens: number;
  usd: number;
  ms: number;
}
export interface VisionFile { model: string; priceNote: string; ranAt: string; rows: VisionRow[] }

type Key = "reject" | { cycles: { drug_names: string[]; infusion_date: string }[] };
const answers = JSON.parse(readFileSync(join(ROOT, "answers.json"), "utf8")) as Record<string, Key>;

const args = process.argv.slice(2);
const force = args.includes("--force");
const onlyArg = args[args.indexOf("--only") + 1];
const only = args.includes("--only") && onlyArg ? onlyArg.split(",") : null;

if (!process.env[API_KEY_ENV]) {
  console.error(`${API_KEY_ENV} is not set in the environment. Nothing was run.`);
  process.exit(2);
}

const prev: VisionFile | null = existsSync(OUT) ? (JSON.parse(readFileSync(OUT, "utf8")) as VisionFile) : null;
const rows: VisionRow[] = prev && prev.model === READER_MODEL && !force ? [...prev.rows] : [];
const usdSoFar = () => rows.reduce((s, r) => s + r.usd, 0);
const save = () => writeFileSync(OUT, JSON.stringify({ model: READER_MODEL, priceNote: `$${PRICE_PER_MTOK.input}/M input, $${PRICE_PER_MTOK.output}/M output`, ranAt: new Date().toISOString(), rows } satisfies VisionFile, null, 1) + "\n");

const files = readdirSync(join(ROOT, "files")).filter((f) => /\.(png|jpe?g|pdf)$/i.test(f) && answers[f]).sort();

for (const file of files) {
  if (only && !only.some((p) => file.startsWith(p))) continue;
  if (rows.some((r) => r.file === file)) { console.log(`skip ${file} (already run)`); continue; }
  if (usdSoFar() + WORST_CASE_FILE_USD > CAP_USD) { console.log(`STOP: spend $${usdSoFar().toFixed(4)} is near the $${CAP_USD} cap`); break; }
  const key = answers[file]!;
  const dates = key === "reject" ? [] : key.cycles.map((c) => c.infusion_date).sort();
  // The files are dated in the past, so "today" is set 3 days before the first expected date (same as the text score).
  const today = dates[0] ? addDays(dates[0], -3) : REALTODAY;
  const bytes = new Uint8Array(readFileSync(join(ROOT, "files", file)));
  const mediaType = sniffMediaType(bytes);
  if (!mediaType) { console.log(`skip ${file}: not an image or PDF`); continue; }
  const t0 = Date.now();
  // Count tokens from every HTTP reply (even one the reader throws away, e.g. a reply with no text), so the spend is exact.
  let inTok = 0, outTok = 0, stop = "";
  const countingFetch: typeof fetch = async (url, init) => {
    const r = await fetch(url, init);
    try {
      const j = (await r.clone().json()) as { usage?: { input_tokens?: number; output_tokens?: number }; stop_reason?: string };
      inTok += j.usage?.input_tokens ?? 0; outTok += j.usage?.output_tokens ?? 0; stop = j.stop_reason ?? stop;
    } catch { /* not JSON: nothing to count */ }
    return r;
  };
  // No cap object here: this script is the only caller and has its own spend stop above.
  const res = await readCalendar({ kind: "image", mediaType, base64: Buffer.from(bytes).toString("base64") }, { today, fetchImpl: countingFetch });
  const row: VisionRow = {
    file, today, status: res.status,
    cycles: res.cycles.map((c) => ({ infusion_date: c.infusion_date, drug_names: c.drug_names })),
    flags: res.flags.map((f) => ({ kind: f.kind, severity: f.severity, ...(f.dates ? { dates: f.dates } : {}) })),
    rejectedDates: res.rejectedDates.length, method: res.method,
    inputTokens: inTok, outputTokens: outTok,
    usd: (inTok * PRICE_PER_MTOK.input + outTok * PRICE_PER_MTOK.output) / 1e6,
    ms: Date.now() - t0,
  };
  rows.push(row);
  save();
  console.log(`${file}: ${row.status}, ${row.cycles.length} cycles, flags [${row.flags.map((f) => f.kind).join(",")}], ${inTok} in / ${outTok} out, $${row.usd.toFixed(4)}, ${row.ms} ms, stop=${stop}`);
}
console.log(`done. total spend so far: $${usdSoFar().toFixed(4)} over ${rows.length} files`);
