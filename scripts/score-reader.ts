/* Scores the text reader on the made-up schedules, and the AI (photo/PDF) reader from its saved live run.
 * Run: npx jiti scripts/score-reader.ts   (writes tests/reader/SCORE.md). Exact match per date; code judges every date.
 * The AI part reads tests/reader/vision-results.json, which scripts/score-vision.ts makes (it needs ANTHROPIC_API_KEY, so this script never spends money). */
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const HERE = dirname(fileURLToPath(import.meta.url));
import { readCalendarText } from "../lib/reader";
import { addDays } from "../lib/reader/rulesApi";
import { scoreVisionRow, totalVision, type VisionKey, type VisionRowLike } from "./vision-score";

const ROOT = resolve(HERE, "../tests/reader/test-schedules");
const REALTODAY = "2026-12-18";
type Key = "reject" | { cycles: { drug_names: string[]; infusion_date: string }[]; override?: unknown; year_missing?: boolean; ambiguous_format?: boolean; note?: string };
const answers = JSON.parse(readFileSync(join(ROOT, "answers.json"), "utf8")) as Record<string, Key>;
const files = readdirSync(join(ROOT, "files")).sort();

interface Row { file: string; kind: string; verdict: string; expected: number; correct: number; extras: number; drugsOk: number; detail: string }
const rows: Row[] = [];
const sameSet = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join();

for (const file of files) {
  const key = answers[file];
  if (!key) continue;
  if (/\.(png|jpg|jpeg|pdf)$/i.test(file)) continue; // images and PDFs are scored from the saved AI run below
  const text = readFileSync(join(ROOT, "files", file), "utf8");
  const dates = key === "reject" ? [] : key.cycles.map((c) => c.infusion_date).filter((d) => !d.startsWith("?"));
  const first = [...dates].sort()[0];
  // The files are dated in the past (Sep-Dec 2026), so the "60 days back" rule would erase them. Use a "today" just before the first date.
  const today = first ? addDays(first, -3) : REALTODAY;
  const res = readCalendarText(text, today);
  const got = res.cycles;
  if (key === "reject") {
    const pass = got.length === 0 && res.status === "reject";
    rows.push({ file, kind: "reject", verdict: pass ? "PASS" : "FAIL", expected: 0, correct: 0, extras: got.length, drugsOk: 0, detail: pass ? "rejected" : `returned ${got.length} cycles` });
    continue;
  }
  const flagKinds = res.flags.map((f) => f.kind);
  if (key.year_missing) {
    const flagged = flagKinds.includes("year_missing");
    const wantMD = key.cycles.map((c) => c.infusion_date.slice(5));
    const gotMD = got.map((c) => c.infusion_date.slice(5));
    const ok = flagged && wantMD.every((d) => gotMD.includes(d)) && res.status === "needs_check";
    rows.push({ file, kind: "year_missing", verdict: ok ? "PASS" : "FAIL", expected: wantMD.length, correct: wantMD.filter((d) => gotMD.includes(d)).length, extras: 0, drugsOk: 0, detail: flagged ? "asked for the year; month-days " + (ok ? "match" : "do not all match") : "did not flag the missing year" });
    continue;
  }
  const want = new Map(key.cycles.map((c) => [c.infusion_date, c.drug_names]));
  let correct = 0, drugsOk = 0;
  for (const [d, drugs] of want) {
    const c = got.find((x) => x.infusion_date === d);
    if (c) { correct++; if (sameSet(c.drug_names, drugs)) drugsOk++; }
  }
  const extras = got.filter((c) => !want.has(c.infusion_date)).length;
  let verdict = correct === want.size && extras === 0 && drugsOk === want.size ? "PASS" : "FAIL";
  let detail = `${correct}/${want.size} dates, ${drugsOk} drug sets, ${extras} extra`;
  if (file.startsWith("09")) {
    const fixed = got.length > 0 && got.every((c) => c.drug_names.includes("oxaliplatin"));
    const asked = flagKinds.includes("unreadable_drug");
    verdict = fixed || asked ? (correct === want.size ? "PASS" : "FAIL") : "FAIL";
    detail += fixed ? "; typo resolved to oxaliplatin" : asked ? "; typo flagged" : "; typo silently wrong";
  }
  if (key.override !== undefined) {
    const o = key.override;
    const w = res.careTeamWindow;
    const okO = o === "invalid" ? w === null && flagKinds.includes("override_invalid") : !!w && w.from_day === (o as { start_day: number }).start_day && w.to_day === (o as { end_day: number }).end_day;
    detail += okO ? "; override ok" : "; override WRONG";
    if (!okO) verdict = "FAIL";
  }
  if (key.ambiguous_format) {
    const okA = flagKinds.includes("ambiguous_format");
    detail += okA ? "; ambiguous flagged" : "; ambiguity not flagged";
    if (!okA) verdict = "FAIL";
  }
  rows.push({ file, kind: "cycles", verdict, expected: want.size, correct, extras, drugsOk, detail });
}

const cyc = rows.filter((r) => r.kind === "cycles");
const exp = cyc.reduce((s, r) => s + r.expected, 0);
const cor = cyc.reduce((s, r) => s + r.correct, 0);
const ext = cyc.reduce((s, r) => s + r.extras, 0);
const drg = cyc.reduce((s, r) => s + r.drugsOk, 0);
const pass = rows.filter((r) => r.verdict === "PASS").length;
const pct = (a: number, b: number) => `${((100 * a) / Math.max(b, 1)).toFixed(1)}%`;

// ---- AI (photo / PDF) reader: scored from the saved live run ----
interface VisionFileLike { model: string; priceNote: string; ranAt: string; rows: (VisionRowLike & { today: string; ms: number })[] }
const visionPath = resolve(HERE, "../tests/reader/vision-results.json");
const vision = existsSync(visionPath) ? (JSON.parse(readFileSync(visionPath, "utf8")) as VisionFileLike) : null;
const vScores = vision ? vision.rows.slice().sort((a, b) => a.file.localeCompare(b.file)).map((r) => {
      if (!answers[r.file]) throw new Error(`vision-results.json has ${r.file} but answers.json has no key for it`);
      return { r, s: scoreVisionRow(r, answers[r.file] as VisionKey) };
    }) : [];
const vt = totalVision(vScores.map((x) => x.s));
const photoRows = vScores.filter((x) => /^6[4-9]/.test(x.r.file));
const cleanRows = vScores.filter((x) => !/^6[4-9]/.test(x.r.file) && !x.s.isReject);
const sub = (xs: typeof vScores) => totalVision(xs.map((x) => x.s));
const usd = (n: number) => `$${n.toFixed(4)}`;

const aiLines: string[] = vision
  ? [
      "## AI reader (photos and PDFs): live run",
      "",
      `Model: **${vision.model}** · run ${vision.ranAt.slice(0, 10)} · every date was judged by code (\`verifyModelOutput\`) and then compared with the answer key here. Price used: ${vision.priceNote} (Anthropic's list price for this model; the console bill is the exact figure).`,
      "",
      `- Files run: **${vt.files}** (${vt.calendarFiles} calendars: ${cleanRows.length} clean renders or PDFs and ${photoRows.length} degraded phone-style photos (64-69); ${vt.rejectFiles} things that are not calendars).`,
      `- Dates: **${vt.correct} / ${vt.expected}** exact (recall ${pct(vt.correct, vt.expected)}). Dates returned that are not in the key: **${vt.wrongAccepted}** (precision ${pct(vt.correct, vt.correct + vt.wrongAccepted)}).`,
      `- **Wrong dates accepted: ${vt.wrongAccepted}.** ${vt.wrongAccepted === 0 ? "Every date the reader returned is in the answer key." : "See the table: these are real failures."}`,
      `- Drug sets right on those dates: **${vt.drugsOk} / ${vt.expected}**.`,
      `- Calendar files with every date and drug right: **${vt.filesPassed - vt.rejectsOk} / ${vt.calendarFiles}**. Not-a-calendar files rejected: **${vt.rejectsOk} / ${vt.rejectFiles}**.`,
      `- "Can't tell" rate: **${vt.needsCheckFiles} / ${vt.calendarFiles}** calendar files came back "check these dates" (always, by design: a photo is never trusted without the person looking). Missed dates: ${vt.missed}${vt.missed ? ` (${vt.missedFlagged} flagged as unreadable or dropped, ${vt.missed - vt.missedFlagged} silent)` : ""}.`,
      `- Clean renders (25-30, 63): **${sub(cleanRows).correct} / ${sub(cleanRows).expected}** dates. Degraded photos (64-69): **${sub(photoRows).correct} / ${sub(photoRows).expected}** dates.`,
      `- Spend: **${usd(vt.usd)}** for ${vt.files} calls (${vt.inputTokens.toLocaleString("en-US")} input + ${vt.outputTokens.toLocaleString("en-US")} output tokens), about ${usd(vt.usd / Math.max(vt.files, 1))} per file. The job cap was $5.`,
      "",
      "| File | Result | Dates | Drug sets | Wrong dates | Tokens in/out | $ |", "|---|---|---|---|---|---|---|",
      ...vScores.map(({ r, s }) =>
        s.isReject
          ? `| ${r.file} | ${s.pass ? "PASS (rejected)" : "FAIL"} | n/a | n/a | ${s.wrongAccepted} | ${r.inputTokens}/${r.outputTokens} | ${usd(r.usd)} |`
          : `| ${r.file} | ${s.pass ? "PASS" : "FAIL"} (${r.status}) | ${s.correct}/${s.expected} | ${s.drugsOk}/${s.expected} | ${s.wrongAccepted} | ${r.inputTokens}/${r.outputTokens} | ${usd(r.usd)} |`),
      "",
      "### AI reader vs text reader",
      "| | Dates exact | Precision | Files all-right | Notes |",
      "|---|---|---|---|---|",
      `| Text reader (no AI), ${rows.length} text files | **${cor} / ${exp}** (${pct(cor, exp)}) | ${pct(cor, cor + ext)} | ${pass} / ${rows.length} | free, instant; built while reading these same files |`,
      `| AI reader, ${vt.files} image and PDF files | **${vt.correct} / ${vt.expected}** (${pct(vt.correct, vt.expected)}) | ${pct(vt.correct, vt.correct + vt.wrongAccepted)} | ${vt.filesPassed} / ${vt.files} | ${usd(vt.usd)} for the whole run; every result still says "check these dates" |`,
      "",
      "These are different files (typed text for the text reader, pictures for the AI reader), so the two numbers are close cousins, not a head-to-head. The text reader's misses are typed edge cases (a year typo, a missing drug); the AI reader was not tried on those.",
      "",
      "### What this does and does not show",
      "- The files are **made-up** calendars drawn by a script. 25-30 and 63 are clean renders, not phone photos. 64-69 are the same schedules made to look like a phone photo (tilted 3-5 degrees, dim, blurred, noisy, JPEG quality 55, dark table behind). Real photos of real clinic printouts (glare, folds, handwriting) can be worse, so treat this as an upper-ish bound.",
      `- ${vt.files} files, one run each. A model is not perfectly repeatable, so this is a sample, not a guarantee.`,
      `- The ${photoRows.length} photos are the same schedules as six of the clean renders, so the real sample is about ${vt.calendarFiles - photoRows.length} different schedules, not ${vt.calendarFiles}. Missing-year, ambiguous-format, handwritten and typo cases were not run through the AI reader.`,
      "- \"Today\" for each file was set to 3 days before its first expected date (same as the text score). With the real date, an old schedule would be partly dropped by the 60-day rule, so this score is about reading, not about that rule.",
      "- The app's date safety does not rest on this score: a photo always ends at a \"check these dates\" screen, and the person confirms each date before anything is used.",
      "- No prompt or reader code was changed in response to these results; the reader was run as it stood at the start of the job.",
      "",
    ]
  : ["## AI reader (photos and PDFs)", "", "**NOT RUN**: no tests/reader/vision-results.json. Run scripts/score-vision.ts with ANTHROPIC_API_KEY in the environment.", ""];

const md = [
  "# Reader score",
  "",
  `Written by \`scripts/score-reader.ts\` (${new Date().toISOString().slice(0, 10)}) · today for each file = first expected date minus 3 days (the files are old, so the real 60-day rule would drop them).`,
  "",
  "## Text reader (no AI)",
  "",
  `- Files run: **${rows.length}** typed schedules (the image and PDF files are scored in the next section).`,
  `- Files passed: **${pass} / ${rows.length}**`,
  `- Dates (calendar files): **${cor} / ${exp}** exact (recall ${pct(cor, exp)}), extras ${ext} (precision ${pct(cor, cor + ext)})`,
  `- Drug sets right on those dates: **${drg} / ${exp}**`,
  "",
  "| File | Result | Detail |", "|---|---|---|",
  ...rows.map((r) => `| ${r.file} | ${r.verdict} | ${r.detail} |`),
  "",
  "### Notes on the text misses (not tuned away)",
  "- **24**: the text says \"Dec 24 2027\" and the answer key says 2026-12-24. The reader refuses a date more than a year away and asks if the person meant 2026-12-24. That is the right behavior. The key or the file likely has a typo.",
  "- **50**: the file has dates but no drug name anywhere (the drug was only in the file name). The reader says it found dates but no drug and asks. It does not guess a drug.",
  "- The parser was built while reading these same files, so this score is likely higher than on a stranger's calendar.",
  "",
  ...aiLines,
].join("\n");
writeFileSync(resolve(HERE, "../tests/reader/SCORE.md"), md);
console.log(md);
