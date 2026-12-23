#!/usr/bin/env node
/**
 * build-numbers.mjs — every number shown on /research, /data and /method, with the file it came from.
 *
 * Reads the finished analysis files (default ~/Hackathons/_data/codethecure, or CT_DATA_ROOT) and the research CSVs
 * already copied into public-data/research/, then writes:
 *   public-data/research/numbers.json   (id → value, display, source file, where in that file)
 *   public-data/research/CHECKSUMS.txt  (SHA-256 of every published file)
 *   public-data/research/README.md      (what is in the folder)
 * Where two files give the same number, the script checks they agree and stops if they do not.
 * Run:  node scripts/build-numbers.mjs        (needs only Node, no installs)
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import os from "node:os";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const PUB = path.join(ROOT, "public-data", "research");
const DATA = process.env.CT_DATA_ROOT || path.join(os.homedir(), "Hackathons", "_data", "codethecure");
const SRC = {
  FINDINGS: path.join(DATA, "data", "FINDINGS.md"),
  VALIDATION: path.join(DATA, "data", "VALIDATION.md"),
  REPLICATION: path.join(DATA, "data", "REPLICATION.md"),
  COVERAGE: path.join(DATA, "data", "research-pack", "COVERAGE-GAPS.md"),
  HEAD3: path.join(DATA, "data2", "HEADLINE-3VIRUS.md"),
  HEAD3CSV: path.join(DATA, "data2", "HEADLINE-3VIRUS.csv"),
  HOSP: path.join(DATA, "data2", "HOSPITAL-TIE.md"),
  HOSPCSV: path.join(DATA, "data2", "hosp_tie_summary.csv"),
  HOSPSTATE: path.join(DATA, "data2", "hosp_tie_by_state.csv"),
  H3OUT: path.join(DATA, "data2", "h3_out.txt"),
  S3OUT: path.join(DATA, "data", "s3_out.txt"),
  METHODNOTES: path.join(DATA, "data", "METHOD-NOTES.md"),
  STATES: path.join(DATA, "data", "s3_states.csv"),
  OUTLOOK: path.join(DATA, "data", "v2_outlook_out.txt"),
  PAPER: path.join(DATA, "paper", "PAPER-DRAFT.md"),
};
for (const [k, p] of Object.entries(SRC)) if (!fs.existsSync(p)) fail(`missing source ${k}: ${p}`);

function fail(msg) { console.error(`build-numbers: ${msg}`); process.exit(1); }
const read = (p) => fs.readFileSync(p, "utf8");
const base = (p) => path.basename(p);
const out = {};
const lineOf = (text, idx) => text.slice(0, idx).split("\n").length;

/** Register one number. display is exactly what a page prints. */
function add(id, value, display, srcPath, where) {
  if (out[id]) fail(`duplicate id ${id}`);
  if (typeof value !== "number" || !Number.isFinite(value)) fail(`${id}: value is not a number (${String(display)})`);
  if (/[^\d%$,.\sa-zA-Z-]/.test(String(display)) || /\.$/.test(String(display))) fail(`${id}: odd display "${display}"`);
  out[id] = { value, display, source: base(srcPath), where };
}
const nf = (n) => Number(n).toLocaleString("en-US");
/** Match a regex in a source file; stop if it is not there (a changed source must not slip by). */
function grab(srcPath, re, label) {
  const text = read(srcPath);
  const m = re.exec(text);
  if (!m) fail(`${base(srcPath)}: pattern for "${label}" not found: ${re}`);
  return { m, where: `line ${lineOf(text, m.index)}` };
}
function same(a, b, what) { if (a !== b) fail(`two files disagree on ${what}: ${a} vs ${b}`); }

/* ---------- CSV helpers ---------- */
function csv(p) {
  const lines = read(p).split(/\r?\n/).filter(Boolean);
  const head = lines[0].split(",");
  return lines.slice(1).map((l) => {
    const cells = []; let cur = "", q = false;
    for (let i = 0; i < l.length; i++) {
      const ch = l[i];
      if (q) { if (ch === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
      else if (ch === '"') q = true; else if (ch === ",") { cells.push(cur); cur = ""; } else cur += ch;
    }
    cells.push(cur);
    return Object.fromEntries(head.map((h, i) => [h, cells[i]]));
  });
}
const pctInt = (x) => Math.round(Number((Number(x) * 100).toFixed(6))); // 0.285 → 29, not 28 (float noise)
/** Add value + range for a share (0–1 numbers) as whole percents. */
function addShare(id, share, lo, hi, srcPath, where) {
  add(id, pctInt(share), `${pctInt(share)}%`, srcPath, where);
  add(`${id}.lo`, pctInt(lo), `${pctInt(lo)}`, srcPath, where);
  add(`${id}.hi`, pctInt(hi), `${pctInt(hi)}%`, srcPath, where);
}

/* ---------- 1. Headline (FINDINGS §1, checked against the CSVs) ---------- */
{
  const F = SRC.FINDINGS;
  let g = grab(F, /\*\*About half \((\d+)%\)[^\n]*plausible range (\d+)–(\d+)% \(95%, resampling states\)\. Unweighted over (\d+) states: (\d+)% \(plausible range (\d+)–(\d+)%\)/, "state headline");
  const [, sw, swl, swh, nStates, su, sul, suh] = g.m;
  add("head.state.weighted", +sw, `${sw}%`, F, g.where); add("head.state.weighted.lo", +swl, swl, F, g.where); add("head.state.weighted.hi", +swh, `${swh}%`, F, g.where);
  add("head.state.n", +nStates, nStates, F, g.where);
  add("head.state.unweighted", +su, `${su}%`, F, g.where); add("head.state.unweighted.lo", +sul, sul, F, g.where); add("head.state.unweighted.hi", +suh, `${suh}%`, F, g.where);

  g = grab(F, /\*\*About 6 in 10 \((\d+)%\)[^\n]*weighted by county population, (\d+) counties; plausible range (\d+)–(\d+)%, resampling states\)\. Unweighted over (\d+) counties: (\d+)% \(plausible range (\d+)–(\d+)%\)/, "county headline");
  const [, cw, cwN, cwl, cwh, cuN, cu, cul, cuh] = g.m;
  add("head.county.weighted", +cw, `${cw}%`, F, g.where); add("head.county.weighted.lo", +cwl, cwl, F, g.where); add("head.county.weighted.hi", +cwh, `${cwh}%`, F, g.where);
  add("head.county.weighted.n", +cwN, cwN, F, g.where);
  add("head.county.unweighted", +cu, `${cu}%`, F, g.where); add("head.county.unweighted.lo", +cul, cul, F, g.where); add("head.county.unweighted.hi", +cuh, `${cuh}%`, F, g.where);
  add("head.county.n", +cuN, cuN, F, g.where);

  g = grab(F, /every 14 days (\d+)% \(plausible range (\d+)–(\d+)%\) in states, (\d+)% \(plausible range (\d+)–(\d+)%\) in counties; every 21 days (\d+)% \(plausible range (\d+)–(\d+)%\) \/ (\d+)% \(plausible range (\d+)–(\d+)%\)/, "4-cycle courses");
  const c = g.m.slice(1).map(Number);
  [["q14.state", 0], ["q14.county", 3], ["q21.state", 6], ["q21.county", 9]].forEach(([k, i]) => {
    add(`head.course4.${k}`, c[i], `${c[i]}%`, F, g.where); add(`head.course4.${k}.lo`, c[i + 1], `${c[i + 1]}`, F, g.where); add(`head.course4.${k}.hi`, c[i + 2], `${c[i + 2]}%`, F, g.where);
  });

  g = grab(F, /One virus at a time, state, one infusion: COVID (\d+)%, flu A (\d+)%, RSV (\d+)%/, "by virus");
  add("head.virus.COVID", +g.m[1], `${g.m[1]}%`, F, g.where); add("head.virus.FluA", +g.m[2], `${g.m[2]}%`, F, g.where); add("head.virus.RSV", +g.m[3], `${g.m[3]}%`, F, g.where);

  g = grab(F, /from (\d+)% \((\w\w)\) to (\d+)% \((\w\w)\), median (\d+)%; states at 0%: (\w\w), (\w\w)/, "state range");
  add("spread.min", +g.m[1], `${g.m[1]}%`, F, g.where); add("spread.max", +g.m[3], `${g.m[3]}%`, F, g.where); add("spread.median", +g.m[5], `${g.m[5]}%`, F, g.where);
  const spreadMinStates = [g.m[2], g.m[6], g.m[7]];

  g = grab(F, /flu about ([\d.]+)–([\d.]+), COVID about ([\d.]+)–([\d.]+), RSV about ([\d.]+)–([\d.]+), Dec 11 run/, "weekly changes");
  [["flu", 1], ["covid", 3], ["rsv", 5]].forEach(([k, i]) => { add(`change.${k}.lo`, +g.m[i], g.m[i], F, g.where); add(`change.${k}.hi`, +g.m[i + 1], g.m[i + 1], F, g.where); });

  g = grab(F, /791 of 9,494 state-weeks changed value or site count, 91 changed level; counties 1,138 of 130,768/, "refresh change");
  add("refresh.state.changed", 791, "791", F, g.where); add("refresh.state.rows", 9494, "9,494", F, g.where); add("refresh.state.level", 91, "91", F, g.where);
  add("refresh.county.level", 1138, "1,138", F, g.where); add("refresh.county.rows", 130768, "130,768", F, g.where);

  g = grab(F, /Age = newest week[^\n]*7 days or less: fresh\. 8–14: "a little old"\. More than 14: \*\*can't tell\*\*/, "freshness rule");
  add("fresh.days", 7, "7", F, g.where); add("fresh.old.lo", 8, "8", F, g.where); add("fresh.old.hi", 14, "14", F, g.where);

  /* replication CSV (primary) + FINDINGS (check) */
  const rep = csv(path.join(PUB, "replication.csv"));
  const R = (season, level, sc) => rep.find((r) => r.season === season && r.level === level && r.schedule_cycles === sc) || fail(`replication.csv row ${season}/${level}/${sc}`);
  const repSrc = path.join(PUB, "replication.csv");
  for (const s of ["2023-24", "2024-25", "2025-26"]) {
    for (const lvl of ["state", "county"]) {
      const r = R(s, lvl, "q14x1");
      addShare(`rep.${s}.${lvl}`, r.mean_share, r.ci95_low, r.ci95_high, repSrc, `season ${s}, level ${lvl}, q14x1`);
      add(`rep.${s}.${lvl}.n`, +r.n_units, nf(r.n_units), repSrc, `season ${s}, level ${lvl}`);
      add(`rep.${s}.${lvl}.saturdays`, +r.n_start_saturdays, r.n_start_saturdays, repSrc, `season ${s}`);
    }
    for (const sc of ["q14x4", "q21x4"]) for (const lvl of ["state", "county"]) {
      const r = R(s, lvl, sc);
      add(`rep.${s}.${lvl}.${sc}`, pctInt(r.mean_share), `${pctInt(r.mean_share)}%`, repSrc, `season ${s}, level ${lvl}, ${sc}`);
    }
  }
  g = grab(F, /2023-24 (\d+)% \(counties (\d+)%\); 2024-25 (\d+)% \(counties (\d+)%\); 2025-26 (\d+)% \(counties (\d+)%\)/, "three winters");
  same(+g.m[1], out["rep.2023-24.state"].value, "2023-24 state"); same(+g.m[2], out["rep.2023-24.county"].value, "2023-24 county");
  same(+g.m[3], out["rep.2024-25.state"].value, "2024-25 state"); same(+g.m[4], out["rep.2024-25.county"].value, "2024-25 county");
  same(+g.m[5], out["rep.2025-26.state"].value, "2025-26 state"); same(+g.m[6], out["rep.2025-26.county"].value, "2025-26 county");
  same(out["rep.2025-26.state"].value, out["head.state.unweighted"].value, "state unweighted headline (CSV vs FINDINGS)");
  same(out["rep.2025-26.county"].value, out["head.county.unweighted"].value, "county unweighted headline (CSV vs FINDINGS)");
  same(out["rep.2025-26.state.lo"].value, out["head.state.unweighted.lo"].value, "state CI low");
  same(out["rep.2025-26.state.hi"].value, out["head.state.unweighted.hi"].value, "state CI high");
  // CI when counties (not states) are resampled: REPLICATION.md says 58–61%, equals the CSV
  g = grab(SRC.REPLICATION, /\*\*60%\*\* \((\d+)–(\d+)\), n=788/, "county CI resampling counties");
  same(+g.m[1], out["rep.2025-26.county.lo"].value, "county CI low"); same(+g.m[2], out["rep.2025-26.county.hi"].value, "county CI high");

  /* by-regimen (one infusion, state level) */
  const byReg = csv(path.join(PUB, "by_regimen.csv")).filter((r) => r.n_cycles === "1" && r.level === "state");
  const regSrc = path.join(PUB, "by_regimen.csv");
  const regimens = [];
  for (const r of byReg) {
    if (!regimens.find((x) => x.id === r.regimen_id)) regimens.push({ id: r.regimen_id, label: r.label, window: r.window_days_after_infusion, source: r.window_source });
  }
  for (const reg of regimens) for (const s of ["2023-24", "2024-25", "2025-26"]) {
    const r = byReg.find((x) => x.regimen_id === reg.id && x.season === s) || fail(`by_regimen ${reg.id} ${s}`);
    add(`reg.${reg.id}.${s}`, pctInt(r.mean_share), `${pctInt(r.mean_share)}%`, regSrc, `regimen ${reg.id}, ${s}, state, 1 cycle`);
  }
  out.__regimens = regimens;
}

/* ---------- 2. 3-virus split: see section 8b (all rows, checked against HEADLINE-3VIRUS.md) ---------- */

/* ---------- 3. State spread (s3_states.csv, one infusion, any of 3 viruses) ---------- */
{
  const rows = csv(SRC.STATES).filter((r) => r.virus === "any").map((r) => ({ state: r.state, share: pctInt(r.share_q14x1) })).sort((a, b) => b.share - a.share || a.state.localeCompare(b.state));
  if (rows.length !== 52) fail(`s3_states.csv: expected 52 jurisdictions, got ${rows.length}`);
  const mean = Math.round(rows.reduce((s, r) => s + Number(csv(SRC.STATES).find((x) => x.state === r.state && x.virus === "any").share_q14x1), 0) / 52 * 100);
  same(mean, out["head.state.unweighted"].value, "mean of 52 states vs headline");
  same(rows[rows.length - 1].share, out["spread.min"].value, "lowest state"); same(rows[0].share, out["spread.max"].value, "highest state");
  const rawShares = csv(SRC.STATES).filter((r) => r.virus === "any").map((r) => Number(r.share_q14x1)).sort((a, b) => a - b);
  same(pctInt((rawShares[25] + rawShares[26]) / 2), out["spread.median"].value, "median state");
  const zeros = rows.filter((r) => r.share === 0).map((r) => r.state).sort();
  same(zeros.join(","), "AZ,SC", "states at 0%");
  rows.forEach((r) => add(`state.${r.state}`, r.share, `${r.share}%`, SRC.STATES, `state ${r.state}, virus any, share_q14x1`));
  out.__stateOrder = rows.map((r) => r.state);
}

/* ---------- 4. Validation ---------- */
{
  const V = SRC.VALIDATION;
  let g = grab(V, /\*\*([\d,]+) site-weeks, 0 mismatches\.\*\*/, "level match");
  add("val.siteweeks", +g.m[1].replace(/,/g, ""), g.m[1], V, g.where); add("val.mismatches", 0, "0", V, g.where);
  g = grab(V, /10 of 10 random state-weeks \(seed (\d+)\)/, "state-week recheck");
  add("val.recheck.n", 10, "10", V, g.where); add("val.recheck.seed", +g.m[1], g.m[1], V, g.where);
  g = grab(V, /bootstrap over states, (\d[\d,]*) resamples, seed (\d+)/, "bootstrap");
  add("val.boot.n", +g.m[1].replace(/,/g, ""), g.m[1], V, g.where); add("val.boot.seed", +g.m[2], g.m[2], V, g.where);

  // lag table: "| COVID | 44 | 0.68 (0.64–0.76) | ... | 10/17/10/2/5 |"
  const text = read(V);
  const sec = text.slice(text.indexOf("## 3. Wastewater against hospital numbers"));
  for (const virus of ["COVID", "Flu A", "RSV"]) {
    const m = new RegExp(`^\\| ${virus} \\| (\\d+) \\| ((?:[\\d.]+ \\([\\d.]+–[\\d.]+\\) \\| ){5})([\\d/]+) \\|`, "m").exec(sec);
    if (!m) fail(`VALIDATION.md lag row ${virus}`);
    const key = virus.replace(" ", "");
    const where = `§3 lag table, row ${virus}`;
    add(`lag.${key}.states`, +m[1], m[1], V, where);
    m[2].trim().replace(/\|$/, "").split("|").forEach((cell, lag) => {
      const c = /([\d.]+) \(([\d.]+)–([\d.]+)\)/.exec(cell);
      add(`lag.${key}.l${lag}`, +c[1], c[1], V, where); add(`lag.${key}.l${lag}.lo`, +c[2], c[2], V, where); add(`lag.${key}.l${lag}.hi`, +c[3], c[3], V, where);
    });
    m[3].split("/").forEach((n, lag) => add(`lag.${key}.best${lag}`, +n, n, V, where));
  }
  // check 4-lag rows against FINDINGS §2 table (same numbers, different file)
  const f = read(SRC.FINDINGS);
  for (const [vir, key] of [["COVID", "COVID"], ["Flu A", "FluA"], ["RSV", "RSV"]]) {
    const m = new RegExp(`^\\| ${vir} \\| \\d+ \\| ([\\d.]+) \\(`, "m").exec(f);
    same(m && m[1], out[`lag.${key}.l0`].display, `lag 0 ${vir} (FINDINGS vs VALIDATION)`);
  }
}

/* ---------- 5. Hospital tie, longer window (HOSPITAL-TIE.md, cross-checked with hosp_tie_summary.csv) ---------- */
{
  const H = SRC.HOSP;
  const text = read(H);
  const csvRows = csv(SRC.HOSPCSV);
  const names = { "COVID-19": "COVID", "Flu A": "FluA", RSV: "RSV" };
  for (const [label, key] of Object.entries(names)) {
    for (let lag = 0; lag <= 3; lag++) {
      const m = new RegExp(`^\\| ${label.replace(/[-]/g, "\\-")} \\| ${lag} \\| (\\d+) \\| ([\\d.]+) \\(([\\d.]+)–([\\d.]+)\\) \\|`, "m").exec(text);
      if (!m) fail(`HOSPITAL-TIE.md row ${label} lag ${lag}`);
      const where = `table row ${label}, lag ${lag}`;
      const c = csvRows.find((r) => r.virus === key && r.lag === String(lag)) || fail(`hosp csv ${key} ${lag}`);
      if (Math.abs(Number(c.state_median_rho) - Number(m[2])) > 0.006) fail(`hosp tie md vs csv differ for ${key} lag ${lag}`);
      add(`hosp.${key}.l${lag}`, +m[2], m[2], H, where); add(`hosp.${key}.l${lag}.lo`, +m[3], m[3], H, where); add(`hosp.${key}.l${lag}.hi`, +m[4], m[4], H, where);
      if (lag === 0) add(`hosp.${key}.states`, +m[1], m[1], H, where);
    }
  }
  let g = grab(H, /typical \(median\) state rank-correlation is \*\*([\d.]+)–([\d.]+)\*\*/, "median rho range");
  add("hosp.range.lo", +g.m[1], g.m[1], H, g.where); add("hosp.range.hi", +g.m[2], g.m[2], H, g.where);
  g = grab(H, /min single state ([\d.]+)/, "weakest state");
  add("hosp.weakest", +g.m[1], g.m[1], H, g.where);
  g = grab(H, /Per-state rho range \(lag 0\): COVID ([\d.]+)–([\d.]+), Flu A ([\d.]+)–([\d.]+), RSV (\d\.\d+)–(\d\.\d+)/, "per-state range");
  [["COVID", 1], ["FluA", 3], ["RSV", 5]].forEach(([k, i]) => { add(`hosp.${k}.stateRange.lo`, +g.m[i], g.m[i], H, g.where); add(`hosp.${k}.stateRange.hi`, +g.m[i + 1], g.m[i + 1], H, g.where); });
  g = grab(H, /(\d+) state-week-virus gaps/, "missing hospital rows");
  add("hosp.gaps", +g.m[1], g.m[1], H, g.where);
}

/* ---------- 6. Outlook that did not work (PAPER-DRAFT §4.4, checked against v2_outlook_out.txt) ---------- */
{
  const P = SRC.PAPER;
  let g = grab(P, /worse than persist on exact category in all (\d+) comparisons \(3 viruses × 3 levels × 1 or 2 weeks\); in (\d+) the 95% interval of the difference is entirely below zero, and the other (\d+) are state level with only (\d+) units/, "outlook");
  add("outlook.comparisons", +g.m[1], g.m[1], P, g.where); add("outlook.clearlyWorse", +g.m[2], g.m[2], P, g.where); add("outlook.stateLevel", +g.m[3], g.m[3], P, g.where); add("outlook.stateUnits", +g.m[4], g.m[4], P, g.where);
  same(+g.m[2] + +g.m[3], +g.m[1], "outlook 14 + 4 = 18");
  g = grab(P, /only (\d+)% \(flu A\) to (\d+)% \(RSV\) were High\+ the next/, "stay High");
  add("outlook.stay.lo", +g.m[1], `${g.m[1]}`, P, g.where); add("outlook.stay.hi", +g.m[2], `${g.m[2]}%`, P, g.where);
  // The paper's "50% (flu A) to 64% (RSV)" must be the first (site-level) block of the 1-week sections of the raw run.
  const o = read(SRC.OUTLOOK);
  for (const [virus, pct] of [["FluA", g.m[1]], ["RSV", g.m[2]]]) {
    const sec = o.split(/\r?\n/);
    const at = sec.findIndex((l) => l.startsWith(`--- ${virus}, 1-week outlook`));
    const line = at >= 0 ? sec.slice(at, at + 3).find((l) => l.startsWith("base rates:")) : undefined;
    if (!line || !line.includes(`of cases already High+, ${pct}% are still High+`)) fail(`v2_outlook_out.txt: ${virus} 1-week stay-High is not ${pct}%`);
  }
}

/* ---------- 7. Who the map misses (COVERAGE-GAPS.md vs coverage_gaps.csv / coverage_fallback.csv) ---------- */
{
  const gaps = csv(path.join(PUB, "coverage_gaps.csv"));
  const us = gaps.find((r) => r.state === "US_total") || fail("coverage_gaps US_total");
  const G = path.join(PUB, "coverage_gaps.csv");
  const p1 = (x) => (Number(x) * 100).toFixed(1);
  add("cov.nosite.any", +p1(us.share_people_no_site_in_county), `${p1(us.share_people_no_site_in_county)}%`, G, "US_total.share_people_no_site_in_county");
  add("cov.nosite.recent", +p1(us.share_people_no_site_recent_3wk), `${p1(us.share_people_no_site_recent_3wk)}%`, G, "US_total.share_people_no_site_recent_3wk");
  add("cov.nosite.urban", +p1(us.share_urban_people_no_site), `${p1(us.share_urban_people_no_site)}%`, G, "US_total.share_urban_people_no_site");
  add("cov.nosite.rural", +p1(us.share_rural_people_no_site), `${p1(us.share_rural_people_no_site)}%`, G, "US_total.share_rural_people_no_site");
  add("cov.counties.site", +us.counties_with_site, nf(us.counties_with_site), G, "US_total.counties_with_site");
  add("cov.counties.all", +us.counties, nf(us.counties), G, "US_total.counties");
  add("cov.people", +us.population_2020, nf(us.population_2020), G, "US_total.population_2020");
  const ratio = (Number(us.share_rural_people_no_site) / Number(us.share_urban_people_no_site)).toFixed(1);
  add("cov.ratio", +ratio, ratio, G, "rural share ÷ urban share, from the two rows above");
  const C = SRC.COVERAGE;
  let g = grab(C, /\*\*28\.1%\*\* \(93\.1M of 331\.4M\) \| 859 of 3,143/, "coverage md headline");
  same(out["cov.nosite.any"].display, "28.1%", "coverage md vs csv (any)");
  g = grab(C, /about \*\*2\.9 times\*\*/, "ratio md"); same(out["cov.ratio"].display, "2.9", "rural/urban ratio md vs csv");
  g = grab(C, /\*\*ND 100% \(no site ever in CDC's data\)\*\*/, "ND");
  const nd = gaps.find((r) => r.state === "ND"); same(nd.counties_with_site, "0", "ND counties with a site");
  add("cov.nd.nosite", 100, "100%", C, g.where);
  g = grab(C, /\*\*51\.8% of ZIP areas \(([\d,]+) of ([\d,]+)\)/, "ZIP areas");
  add("cov.zip.share", 51.8, "51.8%", C, g.where); add("cov.zip.n", +g.m[1].replace(/,/g, ""), g.m[1], C, g.where); add("cov.zip.all", +g.m[2].replace(/,/g, ""), g.m[2], C, g.where);
  const fb = csv(path.join(PUB, "coverage_fallback.csv"));
  const FB = path.join(PUB, "coverage_fallback.csv");
  for (const [fallback, key] of [["state_others", "state"], ["nation_others", "nation"]]) {
    const r = fb.find((x) => x.group === "all" && x.fallback === fallback && x.pathogen === "ALL") || fail(`fallback ${fallback}`);
    add(`fb.${key}.weeks`, +r.county_weeks, nf(r.county_weeks), FB, `all/${fallback}/ALL`);
    add(`fb.${key}.same`, +r.same_level_pct, `${r.same_level_pct}%`, FB, `all/${fallback}/ALL`);
    add(`fb.${key}.within1`, +r.within_one_level_pct, `${r.within_one_level_pct}%`, FB, `all/${fallback}/ALL`);
    add(`fb.${key}.missed`, +r.high_plus_missed_pct_of_truth, `${r.high_plus_missed_pct_of_truth}%`, FB, `all/${fallback}/ALL`);
    add(`fb.${key}.false`, +r.high_plus_false_alarm_pct, `${r.high_plus_false_alarm_pct}%`, FB, `all/${fallback}/ALL`);
    add(`fb.${key}.truth`, +r.high_plus_truth_pct, `${r.high_plus_truth_pct}%`, FB, `all/${fallback}/ALL`);
  }
  g = grab(SRC.FINDINGS, /same level 68\.0% of 129,223 county-weeks \(national fallback 60\.6%\), within one level 88\.2%, but it MISSED 57\.3%/, "fallback in FINDINGS");
  same(out["fb.state.same"].display, "68.0%", "fallback same-level (csv vs FINDINGS)");
}

/* ---------- 8. Method constants and the intro numbers ---------- */
{
  const DD = path.join(PUB, "DATA-DICTIONARY.md");
  grab(DD, /18 start Saturdays Nov 1 2025 – Feb 28 2026|the 18 Saturdays Nov 1 2025 – Feb 28 2026/, "18 Saturdays");
  grab(DD, /day 7–12 window/, "window 7–12");
  grab(DD, /5,000 resamples of units, seed 20261218/, "bootstrap seed in dictionary");
  add("m.saturdays", 18, "18", DD, "overlap.csv section");
  add("m.window.lo", 7, "7", DD, "overlap.csv section"); add("m.window.hi", 12, "12", DD, "overlap.csv section");
  add("m.cycles.a", 4, "4", DD, "overlap_4_cycles / overlap_6_cycles"); add("m.cycles.b", 6, "6", DD, "overlap_4_cycles / overlap_6_cycles");
  add("m.q.a", 14, "14", DD, "schedule column"); add("m.q.b", 21, "21", DD, "schedule column");
  add("m.minweeks", 12, "12", DD, "overlap.csv rules (data in at least 12 of the 18 winter weeks)"); grab(DD, /≥12 of the 18 winter weeks/, "12 of 18 weeks");
  add("m.boot.n", 5000, "5,000", DD, "replication.csv section"); add("m.boot.seed", 20261218, "20261218", DD, "replication.csv section");
  add("m.fever", 100.4, "100.4", SRC.PAPER, "§1 Introduction (CDC fever line)"); grab(SRC.PAPER, /temperature of 100\.4°F \(38°C\) or higher/, "fever");
  let g = grab(SRC.PAPER, /about ([\d,]+) US hospital stays in 2012 \(([\d,]+) adults \+ ([\d,]+) children; the sum is mine\) costing about \$([\d.]+) billion/, "Tai stays");
  add("tai.stays", +g.m[1].replace(/,/g, ""), g.m[1], SRC.PAPER, g.where);
  same(+g.m[2].replace(/,/g, "") + +g.m[3].replace(/,/g, ""), +g.m[1].replace(/,/g, ""), "Tai adults + children");
  add("tai.cost", +g.m[4], `$${g.m[4]} billion`, SRC.PAPER, g.where);
  g = grab(SRC.PAPER, /mean adult stay of ([\d.]+) days/, "Tai days");
  add("tai.days", +g.m[1], g.m[1], SRC.PAPER, g.where);
}


/* ---------- 8a. Files copied into public-data/research so a reader can open what the numbers came from ---------- */
const COPIES = { "three_virus.csv": SRC.HEAD3CSV, "hospital_tie_summary.csv": SRC.HOSPCSV, "hospital_tie_by_state.csv": SRC.HOSPSTATE };
for (const [name, from] of Object.entries(COPIES)) fs.copyFileSync(from, path.join(PUB, name));
const P3 = path.join(PUB, "three_virus.csv");

/* ---------- 8b. One virus at a time: every row of HEADLINE-3VIRUS, checked against its own .md table ---------- */
{
  const rows = csv(P3);
  const LABEL = { COVID: "COVID", RSV: "RSV", covrsv: "COVID or RSV", any3: "any of COVID, Flu A, RSV" };
  const CSV_NAME = { COVID: "COVID", RSV: "RSV", covrsv: "any of COVID+RSV", any3: "any of COVID+FluA+RSV" };
  const md = read(SRC.HEAD3);
  for (const level of ["state", "county"]) for (const key of Object.keys(LABEL)) {
    const r = rows.find((x) => x.level === level && x.virus === CSV_NAME[key]) || fail(`three_virus.csv ${level} ${CSV_NAME[key]}`);
    const where = `${level} ${CSV_NAME[key]}`;
    const mdRe = new RegExp(`\\| ${level === "state" ? "State" : "County"} \\| (?:\\*\\*)?${LABEL[key]}(?:\\*\\*)? \\| (\\d+) \\| (?:\\*\\*)?(\\d+)%(?:\\*\\*)? \\| (\\d+)–(\\d+)% \\| (\\d+) \\|`);
    const m = mdRe.exec(md) || fail(`HEADLINE-3VIRUS.md row ${level} ${LABEL[key]}`);
    // The .md prints whole percents from unrounded numbers; the csv holds 3 decimals. Accept the md value if it is inside the csv's own rounding.
    const near = (mdVal, csvShare, what) => { if (Math.abs(mdVal - Number(csvShare) * 100) > 0.51) fail(`3-virus ${where}: ${what} md ${mdVal} vs csv ${csvShare}`); };
    same(+m[1], +r.units, `3-virus ${where}: units (md vs csv)`); near(+m[2], r.mean_share, "share"); near(+m[3], r.ci95_low, "CI low"); near(+m[4], r.ci95_high, "CI high");
    same(+m[5], +r.units_with_zero, `3-virus ${where}: units at 0%`);
    const shareId = `h3.${level}.${key}`;
    add(shareId, +m[2], `${m[2]}%`, SRC.HEAD3, where); add(`${shareId}.lo`, +m[3], m[3], SRC.HEAD3, where); add(`${shareId}.hi`, +m[4], `${m[4]}%`, SRC.HEAD3, where);
    add(`${shareId}.units`, +r.units, nf(r.units), P3, where);
    add(`${shareId}.zero`, +r.units_with_zero, nf(r.units_with_zero), P3, where);
  }
  same(out["h3.state.COVID"].value, out["head.virus.COVID"].value, "state COVID (3-virus file vs FINDINGS)");
  same(out["h3.state.RSV"].value, out["head.virus.RSV"].value, "state RSV (3-virus file vs FINDINGS)");
  // the any-of-three row is the headline: same number in two files
  same(out["h3.state.any3"].value, out["head.state.unweighted"].value, "any-of-3 state (3-virus file vs FINDINGS)");
  same(out["h3.county.any3"].value, out["head.county.unweighted"].value, "any-of-3 county (3-virus file vs FINDINGS)");
  same(out["h3.state.any3.lo"].value, out["head.state.unweighted.lo"].value, "any-of-3 state CI low");
  same(out["h3.state.any3.hi"].value, out["head.state.unweighted.hi"].value, "any-of-3 state CI high");

  /* RSV level quirks */
  const o = read(SRC.H3OUT);
  let m = /RSV site-weeks exactly 1\.0 in winter: (\d+) of (\d+) (\d+)%/.exec(o) || fail("h3_out.txt RSV floor line");
  let g = grab(SRC.HEAD3, /exactly 1\.0 for (\d+)% of RSV site-weeks in the winter window \(([\d,]+) of ([\d,]+)\)/, "RSV floor");
  same(+g.m[2].replace(/,/g, ""), +m[1], "RSV floor count (md vs script output)");
  same(+g.m[3].replace(/,/g, ""), +m[2], "RSV site-weeks (md vs script output)");
  same(+g.m[1], +m[3], "RSV floor % (md vs script output)");
  same(Math.round((100 * +m[1]) / +m[2]), +m[3], "RSV floor % recomputed");
  add("rsv.floor.value", 1, "1.0", SRC.HEAD3, g.where); // "exactly 1.0" in the source sentence and in h3.py (v == 1.0)
  add("rsv.floor.pct", +m[3], `${m[3]}%`, SRC.HEAD3, g.where); add("rsv.floor.n", +m[1], nf(m[1]), SRC.HEAD3, g.where); add("rsv.floor.all", +m[2], nf(m[2]), SRC.HEAD3, g.where);
  g = grab(SRC.HEAD3, /MT (\d+)% of site-weeks at 1\.0, OK (\d+)%, OH (\d+)%, SC (\d+)%, UT (\d+)%/, "floor-heavy states");
  const top = [...o.matchAll(/\(([\d.]+), '(\w\w)'\)/g)].map((x) => [x[2], pctInt(x[1])]);
  ["MT", "OK", "OH", "SC", "UT"].forEach((st, i) => {
    same(top[i] && top[i][0], st, `floor-heavy state ${i + 1}`);
    same(top[i][1], +g.m[i + 1], `floor-heavy ${st} % (md vs script output)`);
    add(`rsv.floor.${st}`, top[i][1], `${top[i][1]}%`, SRC.HEAD3, g.where);
  });
  g = grab(SRC.HEAD3, /gives (\d+)% \(state, RSV, one infusion; s3_out\.txt\)/, "RSV any-site rule");
  const s3 = read(SRC.S3OUT); const looser = s3.slice(s3.indexOf("## STATE level, looser"));
  m = /^RSV \| q14x1 \| (\d+)% \|/m.exec(looser) || fail("s3_out.txt looser-rule RSV row");
  same(+m[1], +g.m[1], "RSV any-site % (md vs s3_out.txt)");
  add("rsv.anysite", +g.m[1], `${g.m[1]}%`, SRC.HEAD3, g.where);

  /* CDC cutoffs for the "same number, different virus" warning (METHOD-NOTES table, checked against lib/levels.ts) */
  const mn = read(SRC.METHODNOTES); const lv = read(path.join(ROOT, "lib", "levels.ts"));
  for (const [label, key] of [["COVID-19", "COVID"], ["RSV", "RSV"], ["Influenza A", "FluA"]]) {
    const row = new RegExp(`^\\| ${label} \\| ≤ ([\\d.]+) \\| ≤ ([\\d.]+) \\| ≤ ([\\d.]+) \\| ≤ ([\\d.]+) \\| > ([\\d.]+) \\|`, "m").exec(mn) || fail(`METHOD-NOTES cutoffs row ${label}`);
    const code = new RegExp(`${key}: \\[([\\d., ]+)\\]`).exec(lv) || fail(`lib/levels.ts cutoffs ${key}`);
    same(code[1].split(",").map((x) => Number(x)).join(","), row.slice(1, 5).map(Number).join(","), `cutoffs ${key} (notes vs lib/levels.ts)`);
    same(row[4], row[5], `${key} very-high cutoff`);
    add(`cut.${key}.high`, +row[3], row[3], SRC.METHODNOTES, `cutoff table, ${label}: High is above this`);
    add(`cut.${key}.vhigh`, +row[4], row[4], SRC.METHODNOTES, `cutoff table, ${label}: Very High is above this`);
  }
}

/* ---------- 8c. Hospital tie: whole-US columns, "all positive", weakest state (HOSPITAL-TIE.md vs csv files) ---------- */
{
  const H = SRC.HOSP; const text = read(H); const sum = csv(SRC.HOSPCSV); const byState = csv(SRC.HOSPSTATE);
  for (const [label, key] of [["COVID-19", "COVID"], ["Flu A", "FluA"], ["RSV", "RSV"]]) for (let lag = 0; lag <= 3; lag++) {
    const re = new RegExp(`^\\| ${label.replace("-", "\\-")} \\| ${lag} \\| \\d+ \\| [\\d.]+ \\([\\d.]+–[\\d.]+\\) \\| (\\d+)% \\| ([\\d.]+) \\(([\\d.]+)–([\\d.]+)\\), (\\d+) \\|`, "m");
    const m = re.exec(text) || fail(`HOSPITAL-TIE.md US-level cells ${label} lag ${lag}`);
    const c = sum.find((r) => r.virus === key && r.lag === String(lag)) || fail(`hosp csv ${key} ${lag}`);
    const where = `table row ${label}, lag ${lag}, whole-US columns`;
    if (Math.abs(Number(c.nat_rho) - Number(m[2])) > 0.006 || Math.abs(Number(c.nat_ci_lo) - Number(m[3])) > 0.006 || Math.abs(Number(c.nat_ci_hi) - Number(m[4])) > 0.006 || +c.nat_n_weeks !== +m[5]) fail(`hosp tie US cells md vs csv differ for ${key} lag ${lag}`);
    same(+m[1], Math.round(100 * Number(c.share_positive)), `share of states above 0, ${key} lag ${lag}`);
    add(`hosp.${key}.l${lag}.us`, +m[2], m[2], H, where); add(`hosp.${key}.l${lag}.us.lo`, +m[3], m[3], H, where); add(`hosp.${key}.l${lag}.us.hi`, +m[4], m[4], H, where);
    add(`hosp.${key}.l${lag}.us.weeks`, +m[5], m[5], H, where);
    const rs = byState.filter((r) => r.virus === key && r.lag === String(lag));
    same(rs.length, +c.states, `${key} lag ${lag}: states in hosp_tie_by_state.csv`);
    if (!rs.every((r) => Number(r.rho) > 0)) fail(`${key} lag ${lag}: a state has rho <= 0, but the page says every state was positive`);
  }
  add("hosp.positive", 100, "100%", H, "table, 'States with rho>0' column is 100% in every row (re-checked in hospital_tie_by_state.csv)");
  const minRho = Math.min(...byState.map((r) => Number(r.rho)));
  same(minRho.toFixed(2), out["hosp.weakest"].display, "weakest single state (csv vs md)");
  grab(H, /window is ~14 months with one winter/, "season caveat present in md");
  grab(H, /New admissions \(vdzy-6i9v\) only start Apr 18 2026/, "census-not-admissions caveat present in md");
}

/* ---------- 8d. Replication: the range across winters and how far regimen windows move it ---------- */
{
  const R = path.join(PUB, "replication.csv"); const B = path.join(PUB, "by_regimen.csv");
  const shares = ["2023-24", "2024-25", "2025-26"].map((s) => out[`rep.${s}.state`].value);
  const lo = Math.min(...shares), hi = Math.max(...shares);
  add("rep.range.lo", lo, `${lo}%`, R, "state, q14x1, three winters: lowest");
  add("rep.range.hi", hi, `${hi}%`, R, "state, q14x1, three winters: highest");
  grab(SRC.REPLICATION, new RegExp(`touched a High\\+ week ${lo}% to ${hi}% of the time`), "range line in REPLICATION.md");
  const byReg = csv(B).filter((r) => r.n_cycles === "1" && r.level === "state");
  const ids = [...new Set(byReg.map((r) => r.regimen_id))];
  const SEASONS = ["2023-24", "2024-25", "2025-26"];
  const pct = (id, s) => pctInt((byReg.find((r) => r.regimen_id === id && r.season === s) || fail(`by_regimen ${id} ${s}`)).mean_share);
  const between = ids.map((id) => Math.max(...SEASONS.map((s) => pct(id, s))) - Math.min(...SEASONS.map((s) => pct(id, s))));
  const within = SEASONS.map((s) => Math.max(...ids.map((id) => pct(id, s))) - Math.min(...ids.map((id) => pct(id, s))));
  add("rep.spread.winters.lo", Math.min(...between), `${Math.min(...between)}`, B, "one infusion, state: change from the best to the worst winter, per regimen window; smallest");
  add("rep.spread.winters.hi", Math.max(...between), `${Math.max(...between)}`, B, "same; largest");
  add("rep.spread.windows.max", Math.max(...within), `${Math.max(...within)}`, B, "one infusion, state: gap between the highest and lowest regimen window in one winter; largest of the three winters");
  grab(SRC.REPLICATION, new RegExp(`differ from each other by up to about ${Math.max(...within)} points in one winter`), "regimen spread sentence in REPLICATION.md");
}

/* ---------- 8e. Who the map misses: biggest gaps and the stand-in by virus and by place type ---------- */
{
  const G = path.join(PUB, "coverage_gaps.csv"); const C = SRC.COVERAGE;
  const states = csv(G).filter((r) => r.state !== "US_total");
  const share = (r) => Number(r.share_people_no_site_in_county);
  const byShare = [...states].sort((a, b) => share(b) - share(a) || a.state.localeCompare(b.state));
  let g = grab(C, /Biggest share: \*\*ND 100% \(no site ever in CDC's data\)\*\*, LA 92%, MT 85%, MS 79%, AR 71%, FL 62%, SD 62%, TN 60%, OK 57%, WY 57%/, "biggest share list");
  same(byShare.slice(0, 10).map((r) => r.state).join(","), "ND,LA,MT,MS,AR,FL,SD,TN,OK,WY", "ten biggest shares (csv vs md)");
  const text = g.m[0].replace(/\*/g, "");
  for (const r of byShare.slice(0, 10)) {
    const v = Math.round(share(r) * 100);
    if (!new RegExp(`${r.state} ${v}%`).test(text)) fail(`coverage md share for ${r.state} is not ${v}%`);
    add(`gap.share.${r.state}`, v, `${v}%`, G, `${r.state}.share_people_no_site_in_county`);
  }
  const people = (r) => Number(r.population_2020) * share(r);
  const byPeople = [...states].sort((a, b) => people(b) - people(a)).slice(0, 5);
  g = grab(C, /Most people with no site in their county: \*\*FL 13\.4M \(62%\)\*\*, \*\*TX 11\.1M \(38%\)\*\*, GA 5\.0M \(47%\), LA 4\.3M \(92%\), NC 4\.2M \(40%\)/, "most-people list");
  same(byPeople.map((r) => r.state).join(","), "FL,TX,GA,LA,NC", "five most people with no site (csv vs md)");
  const ptext = g.m[0].replace(/\*/g, "");
  for (const r of byPeople) {
    const mil = (people(r) / 1e6).toFixed(1);
    if (!new RegExp(`${r.state} ${mil.replace(".", "\\.")}M \\(${Math.round(share(r) * 100)}%\\)`).test(ptext)) fail(`coverage md people for ${r.state} is not ${mil}M`);
    add(`gap.people.${r.state}`, +mil, `${mil} million`, G, `${r.state}.population_2020 × share_people_no_site_in_county`);
    if (!out[`gap.share.${r.state}`]) { const v = Math.round(share(r) * 100); add(`gap.share.${r.state}`, v, `${v}%`, G, `${r.state}.share_people_no_site_in_county`); }
  }
  out.__gapOrder = byShare.slice(0, 10).map((r) => r.state);
  out.__gapPeopleOrder = byPeople.map((r) => r.state);

  const FB = path.join(PUB, "coverage_fallback.csv"); const fb = csv(FB);
  const pick = (group, fallback, pathogen) => fb.find((x) => x.group === group && x.fallback === fallback && x.pathogen === pathogen) || fail(`fallback ${group}/${fallback}/${pathogen}`);
  for (const key of ["COVID", "FluA", "RSV"]) {
    const r = pick("all", "state_others", key);
    add(`fb.state.${key}.same`, +r.same_level_pct, `${r.same_level_pct}%`, FB, `all/state_others/${key}`);
    add(`fb.state.${key}.missed`, +r.high_plus_missed_pct_of_truth, `${r.high_plus_missed_pct_of_truth}%`, FB, `all/state_others/${key}`);
  }
  for (const [key, group] of [["rural", "mostly_rural"], ["urban", "mostly_urban"]]) {
    const r = pick(group, "state_others", "ALL");
    add(`fb.state.${key}.same`, +r.same_level_pct, `${r.same_level_pct}%`, FB, `${group}/state_others/ALL`);
    add(`fb.state.${key}.missed`, +r.high_plus_missed_pct_of_truth, `${r.high_plus_missed_pct_of_truth}%`, FB, `${group}/state_others/ALL`);
  }
  g = grab(C, /By virus, state fallback same-level: COVID ([\d.]+)%, flu A ([\d.]+)%, RSV ([\d.]+)%; High\+ missed: COVID ([\d.]+)%, flu A ([\d.]+)%, RSV ([\d.]+)%\./, "fallback by virus");
  [["COVID", "same"], ["FluA", "same"], ["RSV", "same"], ["COVID", "missed"], ["FluA", "missed"], ["RSV", "missed"]].forEach(([k, w], i) => same(`${g.m[i + 1]}%`, out[`fb.state.${k}.${w}`].display, `fallback ${k} ${w} (md vs csv)`));
  g = grab(C, /Mostly rural counties: ([\d.]+)% same level, ([\d.]+)% of High\+ weeks missed\. Mostly urban: ([\d.]+)% and ([\d.]+)%/, "rural and urban fallback");
  same(`${g.m[1]}%`, out["fb.state.rural.same"].display, "mostly rural same level (md vs csv)");
  same(`${g.m[2]}%`, out["fb.state.rural.missed"].display, "mostly rural missed (md vs csv)");
  same(`${g.m[3]}%`, out["fb.state.urban.same"].display, "mostly urban same level (md vs csv)");
  same(`${g.m[4]}%`, out["fb.state.urban.missed"].display, "mostly urban missed (md vs csv)");
}

/* ---------- 8d. Rigor tables from scripts/sensitivity.py: window sensitivity, the held-out winter, coverage of each check ---------- */
{
  const S = path.join(PUB, "sensitivity.csv"), sens = csv(S);
  const pct1 = (x) => Math.round(Number(x) * 1000) / 10;
  const KIND = { saturdays: "sat", "mon-fri": "wk" };
  const near1 = (a, b, what) => { if (Math.abs(a - b) > 1) fail(`${what}: ${a} vs ${b} (more than 1 point of resampling noise)`); };
  const windows = [...new Set(sens.map((r) => r.window_id))];
  for (const id of windows) {
    const [lo, hi] = sens.find((r) => r.window_id === id).window_days.split("-");
    add(`win.${id}.lo`, +lo, lo, S, `window_id ${id}, first day`); add(`win.${id}.hi`, +hi, hi, S, `window_id ${id}, last day`);
  }
  for (const r of sens) {
    const w = r.winter, where = `${r.window_id}, ${w}, ${r.level}, ${r.start_days}`;
    if (r.start_days === "saturdays") { // the same rows are already on the page from older files
      if (r.window_id === "default") {
        const old = `rep.${w}.${r.level}`;
        same(pctInt(r.share_hit), out[old].value, `days 7-12 ${where}`); same(+r.n_places, out[`${old}.n`].value, `places ${where}`);
        if (r.level === "state") { near1(pctInt(r.ci95_low), out[`${old}.lo`].value, `low end ${where}`); near1(pctInt(r.ci95_high), out[`${old}.hi`].value, `high end ${where}`); }
      } else if (r.level === "state" && out[`reg.${r.window_id}.${w}`]) same(pctInt(r.share_hit), out[`reg.${r.window_id}.${w}`].value, `treatment window ${where}`);
    }
    if (w !== "2025-26" && r.window_id !== "default") continue; // the pages print every window for the main winter, and days 7-12 for all three
    const id = `sens.${r.window_id}.${w}.${r.level}.${KIND[r.start_days]}`;
    addShare(id, r.share_hit, r.ci95_low, r.ci95_high, S, where);
    add(`${id}.ct`, pct1(r.share_cant_tell), `${pct1(r.share_cant_tell).toFixed(1)}%`, S, `${where}, share_cant_tell`);
    if (r.window_id === "default" && r.start_days === "saturdays") {
      add(`sens.n.${w}.${r.level}`, +r.n_places, nf(r.n_places), S, where);
      if (r.level === "county") add(`sens.people.${w}`, pctInt(r.share_people_in_counted_counties), `${pctInt(r.share_people_in_counted_counties)}%`, S, `${where}, share_people_in_counted_counties`);
    }
  }
  near1(out["sens.default.2025-26.county.sat.lo"].value, out["head.county.unweighted.lo"].value, "county headline, low end");
  near1(out["sens.default.2025-26.county.sat.hi"].value, out["head.county.unweighted.hi"].value, "county headline, high end");
  for (const level of ["state", "county"]) {
    for (const [kind, short] of Object.entries(KIND)) { // smallest and biggest result over all seven windows
      const v = sens.filter((r) => r.winter === "2025-26" && r.level === level && r.start_days === kind).map((r) => pctInt(r.share_hit));
      add(`sens.range.${level}.${short}.lo`, Math.min(...v), `${Math.min(...v)}%`, S, `2025-26, ${level}, ${kind}, share_hit: lowest of all windows`);
      add(`sens.range.${level}.${short}.hi`, Math.max(...v), `${Math.max(...v)}%`, S, `2025-26, ${level}, ${kind}, share_hit: highest of all windows`);
      const ct = sens.filter((r) => r.winter === "2025-26" && r.level === level && r.start_days === kind).map((r) => pct1(r.share_cant_tell));
      add(`sens.ct.${level}.${short}.lo`, Math.min(...ct), Math.min(...ct).toFixed(1), S, `2025-26, ${level}, ${kind}, share_cant_tell: lowest of all windows`);
      add(`sens.ct.${level}.${short}.hi`, Math.max(...ct), `${Math.max(...ct).toFixed(1)}%`, S, `2025-26, ${level}, ${kind}, share_cant_tell: highest of all windows`);
    }
    const d = sens.find((r) => r.winter === "2025-26" && r.level === level && r.window_id === "default" && r.start_days === "saturdays");
    add(`sens.ceiling.${level}`, pctInt(+d.share_hit + +d.share_cant_tell), `${pctInt(+d.share_hit + +d.share_cant_tell)}%`, S, `default, 2025-26, ${level}, saturdays, share_hit + share_cant_tell`);
  }
  const code = path.join(ROOT, "scripts", "sensitivity.py"); const b = grab(code, /^NBOOT, SEED = (\d+), (\d+)/m, "resamples");
  add("sens.boot.n", +b.m[1], nf(b.m[1]), code, b.where);

  const C = path.join(PUB, "cycles.csv"), courses = csv(C);
  for (const r of courses) {
    const id = `cyc.${r.winter}.${r.level}.${r.schedule_cycles}`, where = `${r.schedule_cycles}, ${r.winter}, ${r.level}`;
    same(pctInt(r.share_hit), out[`rep.${r.winter}.${r.level}.${r.schedule_cycles}`].value, `four cycles ${where}`);
    addShare(id, r.share_hit, r.ci95_low, r.ci95_high, C, where);
    add(`${id}.ct`, pct1(r.share_cant_tell), `${pct1(r.share_cant_tell).toFixed(1)}%`, C, `${where}, share_cant_tell`);
  }
  // can't-tell shares for whole tables: the lowest and highest cell
  const spread = (id, rows, src, where) => {
    const v = rows.map((r) => pct1(r.share_cant_tell)); if (!v.length) fail(`${id}: no rows`);
    add(`${id}.lo`, Math.min(...v), Math.min(...v).toFixed(1), src, `${where}, share_cant_tell: lowest`);
    add(`${id}.hi`, Math.max(...v), `${Math.max(...v).toFixed(1)}%`, src, `${where}, share_cant_tell: highest`);
  };
  for (const level of ["state", "county"]) spread(`cyc.ct.${level}`, courses.filter((r) => r.level === level), C, `${level}, all winters and cycle lengths`);
  spread("reg.ct", sens.filter((r) => r.level === "state" && r.start_days === "saturdays" && !["wide", "narrow"].includes(r.window_id)), S, "state, saturdays, all winters, treatment windows");

  const H = path.join(PUB, "held_out.csv");
  for (const r of csv(H)) {
    if (r.start_days !== "saturdays") continue;
    const id = `held.${r.held_out_winter}.${r.level}`, where = `${r.held_out_winter} against ${r.compared_with}, ${r.level}, saturdays, places in both winters`;
    add(`${id}.n`, +r.n_places_in_both, nf(r.n_places_in_both), H, where);
    addShare(`${id}.old`, r.share_held_out, r.held_out_ci95_low, r.held_out_ci95_high, H, `${where}, older winter`);
    addShare(`${id}.new`, r.share_compared, r.compared_ci95_low, r.compared_ci95_high, H, `${where}, 2025-26`);
    for (const [k, v] of [["old", r.held_out_cant_tell], ["new", r.compared_cant_tell]]) add(`${id}.${k}.ct`, pct1(v), `${pct1(v).toFixed(1)}%`, H, `${where}, ${k} winter, can't tell`);
    for (const [k, v] of [["diff", r.difference], ["diff.lo", r.ci95_low], ["diff.hi", r.ci95_high]]) add(`${id}.${k}`, pctInt(v), `${pctInt(v)}`, H, where);
    if (r.level === "county") add(`${id}.people`, pctInt(r.share_people_in_places), `${pctInt(r.share_people_in_places)}%`, H, `${where}, share_people_in_places`);
  }
  const A = path.join(PUB, "accuracy_coverage.csv"), a = csv(A).find((r) => r.check === "state_stand_in") || fail("accuracy_coverage row state_stand_in");
  same(+a.county_weeks_graded, out["fb.state.weeks"].value, "stand-in county-weeks (accuracy_coverage vs coverage_fallback)");
  add("fb.state.people", pctInt(a.share_people_in_graded_counties), `${pctInt(a.share_people_in_graded_counties)}%`, A, "state_stand_in, share_people_in_graded_counties");
  add("fb.state.counties", +a.counties_graded, nf(a.counties_graded), A, "state_stand_in, counties_graded");
  const skipped = pct1(1 - a.county_weeks_graded / a.county_weeks_with_reading);
  add("fb.state.ungraded", skipped, `${skipped.toFixed(1)}%`, A, "state_stand_in, 1 - county_weeks_graded / county_weeks_with_reading");
}

/* ---------- 9. File manifest ---------- */
const DESC = {
  "county_week.csv": "Virus level by county, virus and week",
  "state_week.csv": "Virus level by state, virus and week",
  "overlap.csv": "Did the usual low days touch a High week? By county, schedule and start week",
  "replication.csv": "The same overlap on three winters, with 95% ranges",
  "by_regimen.csv": "The overlap using each treatment plan’s own usual window, three winters",
  "sensitivity.csv": "The overlap for seven low-count windows, three winters and two kinds of start day, with 95% ranges and the can’t-tell share",
  "cycles.csv": "Four infusions in a row: share of start dates that hit, three winters, with 95% ranges and the can’t-tell share",
  "held_out.csv": "Winters 2023–24 and 2024–25, held out from my choices, against winter 2025–26 in the same places",
  "accuracy_coverage.csv": "How many counties and people the ‘rest of the state’ test could be graded for",
  "coverage_gaps.csv": "Who has no wastewater site in their county, by state",
  "coverage_fallback.csv": "How wrong the ‘rest of the state’ fallback is when a county has no site",
  "three_virus.csv": "One virus at a time: share of start dates that hit, with 95% ranges",
  "hospital_tie_summary.csv": "Wastewater against patients in hospital: median state and whole-US correlation, by virus and lag",
  "hospital_tie_by_state.csv": "The same correlation for every state, by virus and lag",
  "DATA-DICTIONARY.md": "What every column means",
  "LICENSE-AND-CREDITS.md": "Who made the data and how you may use it",
  "VALIDATION.md": "How the levels and the checks were tested",
  "REPLICATION.md": "Three winters and the by-treatment-plan table",
  "COVERAGE-GAPS.md": "Who the wastewater map misses",
  "numbers.json": "Every number on the research pages, with the file it came from",
  "README.md": "What is in this folder",
  "CHECKSUMS.txt": "SHA-256 of each file",
};
const dict = read(path.join(PUB, "DATA-DICTIONARY.md"));
const claimedRows = {};
{
  let m = /## county_week\.csv \(([\d,]+) rows, (\d+) counties\) and state_week\.csv \(([\d,]+) rows, (\d+) jurisdictions\)/.exec(dict) || fail("dictionary heading for county/state");
  claimedRows["county_week.csv"] = +m[1].replace(/,/g, ""); claimedRows["state_week.csv"] = +m[3].replace(/,/g, "");
  out.__counties = +m[2]; out.__jurisdictions = +m[4];
  m = /## overlap\.csv \(([\d,]+) rows = (\d+) counties × (\d+) schedules × (\d+) start weeks\)/.exec(dict) || fail("dictionary heading for overlap");
  claimedRows["overlap.csv"] = +m[1].replace(/,/g, "");
  if (+m[2] * +m[3] * +m[4] !== claimedRows["overlap.csv"]) fail("dictionary overlap rows != counties × schedules × weeks");
  m = /## coverage_gaps\.csv \((\d+) rows/.exec(dict) || fail("dictionary heading for coverage_gaps");
  claimedRows["coverage_gaps.csv"] = +m[1];
  for (const name of ["sensitivity.csv", "cycles.csv", "held_out.csv", "accuracy_coverage.csv"]) {
    m = new RegExp(`## ${name.replace(".", "\\.")} \\((\\d+) rows?\\)`).exec(dict) || fail(`dictionary heading for ${name}`);
    claimedRows[name] = +m[1];
  }
}
const DDp = path.join(PUB, "DATA-DICTIONARY.md");
add("data.county.rows", claimedRows["county_week.csv"], nf(claimedRows["county_week.csv"]), DDp, "county_week.csv heading (checked against the file)");
add("data.state.rows", claimedRows["state_week.csv"], nf(claimedRows["state_week.csv"]), DDp, "state_week.csv heading (checked against the file)");
add("data.overlap.rows", claimedRows["overlap.csv"], nf(claimedRows["overlap.csv"]), DDp, "overlap.csv heading (checked against the file)");
add("data.counties", out.__counties, nf(out.__counties), DDp, "county_week.csv heading");
add("data.jurisdictions", out.__jurisdictions, nf(out.__jurisdictions), DDp, "state_week.csv heading");
function buildManifest(withNumbers) {
  const names = fs.readdirSync(PUB).filter((n) => !n.startsWith(".") && (n.endsWith(".csv") || n.endsWith(".md") || n.endsWith(".txt") || n.endsWith(".json")) && (withNumbers || n !== "numbers.json") && n !== "CHECKSUMS.txt").sort();
  return names.map((name) => {
    const buf = fs.readFileSync(path.join(PUB, name));
    const rows = name.endsWith(".csv") ? buf.toString("utf8").split("\n").filter(Boolean).length - 1 : null;
    return { name, bytes: buf.length, rows, dictionaryRows: claimedRows[name] ?? null, sha256: crypto.createHash("sha256").update(buf).digest("hex"), description: DESC[name] || "" };
  });
}
for (const f of buildManifest(false)) if (f.dictionaryRows != null && f.rows !== f.dictionaryRows) fail(`${f.name}: ${f.rows} rows on disk, data dictionary says ${f.dictionaryRows}`);
const sites = out["val.siteweeks"].value;

/* README (written before the manifest so its own size is right) */
const files = buildManifest(false);
fs.writeFileSync(path.join(PUB, "README.md"), [
  "# Low Days research files",
  "Not medical advice. Non-commercial use only (some rows come from WastewaterSCAN, CC BY-NC 4.0). Read LICENSE-AND-CREDITS.md before you share.",
  `Data: CDC National Wastewater Surveillance System (data.cdc.gov), built from the Dec 18 2026 snapshot (${nf(sites)} site-weeks). Weeks run Sunday to Saturday.`,
  "",
  "| File | What it is |", "|---|---|",
  ...Object.keys(DESC).filter((n) => n !== "README.md").map((n) => `| ${n} | ${DESC[n]} |`),
  "",
  "numbers.json lists every number printed on the /research, /data and /method pages, with the file and place it came from.",
  "CHECKSUMS.txt lets you check a download: `shasum -a 256 <file>`.",
  "Pictures (fig1 to fig5, PNG) are the figures on /research. The bar charts on /research and /method are drawn from numbers.json.",
  "The code that made these files is described in DATA-DICTIONARY.md and VALIDATION.md. The pages themselves are rebuilt from these files by scripts/build-numbers.mjs.",
  "",
].join("\n"));

const meta = { builtFrom: "Dec 18 2026 snapshot (newest CDC week ending 2026-12-12)", note: "Each entry: value, display (exactly what the page prints), source (file) and where (place in that file). Built by scripts/build-numbers.mjs." };
const regimens = out.__regimens; const stateOrder = out.__stateOrder; const gapOrder = out.__gapOrder; const gapPeopleOrder = out.__gapPeopleOrder;
delete out.__regimens; delete out.__stateOrder; delete out.__gapOrder; delete out.__gapPeopleOrder; const counties = out.__counties, jurisdictions = out.__jurisdictions; delete out.__counties; delete out.__jurisdictions;
const sortedNumbers = Object.fromEntries(Object.keys(out).sort().map((k) => [k, out[k]]));
fs.writeFileSync(path.join(PUB, "numbers.json"), JSON.stringify({ meta, regimens, stateOrder, gapOrder, gapPeopleOrder, counts: { counties, jurisdictions }, files: [], numbers: sortedNumbers }, null, 1) + "\n");
// final manifest includes README + numbers.json (their own hashes); numbers.json lists files but not its own hash
const finalFiles = buildManifest(true).map((f) => (f.name === "numbers.json" ? { ...f, bytes: null, sha256: null } : f));
const manifestLess = JSON.parse(read(path.join(PUB, "numbers.json")));
manifestLess.files = finalFiles.filter((f) => f.name !== "numbers.json").concat([{ name: "numbers.json", bytes: null, rows: null, dictionaryRows: null, sha256: null, description: DESC["numbers.json"] }]);
fs.writeFileSync(path.join(PUB, "numbers.json"), JSON.stringify(manifestLess, null, 1) + "\n");
const sums = fs.readdirSync(PUB).filter((n) => !n.startsWith(".") && n !== "CHECKSUMS.txt").sort().map((n) => `${crypto.createHash("sha256").update(fs.readFileSync(path.join(PUB, n))).digest("hex")}  ${n}`);
fs.writeFileSync(path.join(PUB, "CHECKSUMS.txt"), sums.join("\n") + "\n");
console.log(`build-numbers: ${Object.keys(sortedNumbers).length} numbers, ${sums.length} files checksummed. OK`);
