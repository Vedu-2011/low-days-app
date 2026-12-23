import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { scoreVisionRow, totalVision, type VisionKey, type VisionRowLike } from "../../scripts/vision-score";

const key: VisionKey = { cycles: [
  { infusion_date: "2026-11-02", drug_names: ["doxorubicin", "cyclophosphamide"] },
  { infusion_date: "2026-11-23", drug_names: ["doxorubicin", "cyclophosphamide"] },
] };
const row = (over: Partial<VisionRowLike>): VisionRowLike => ({
  file: "x.png", status: "needs_check", rejectedDates: 0, inputTokens: 100, outputTokens: 10, usd: 0.001,
  flags: [{ kind: "date_unsure" }],
  cycles: [
    { infusion_date: "2026-11-02", drug_names: ["cyclophosphamide", "doxorubicin"] },
    { infusion_date: "2026-11-23", drug_names: ["doxorubicin", "cyclophosphamide"] },
  ],
  ...over,
});

describe("scoreVisionRow", () => {
  it("passes when every date and drug set matches, in any drug order", () => {
    const s = scoreVisionRow(row({}), key);
    expect(s).toMatchObject({ expected: 2, correct: 2, drugsOk: 2, wrongAccepted: 0, missed: 0, pass: true });
  });
  it("counts a returned date that is not in the key as a wrong date accepted", () => {
    const s = scoreVisionRow(row({ cycles: [{ infusion_date: "2026-11-03", drug_names: ["doxorubicin", "cyclophosphamide"] }] }), key);
    expect(s.wrongAccepted).toBe(1);
    expect(s.correct).toBe(0);
    expect(s.pass).toBe(false);
  });
  it("does not let one flag excuse two silent misses", () => {
    const none: VisionRowLike["cycles"] = [];
    expect(scoreVisionRow(row({ cycles: none, flags: [{ kind: "unreadable_drug" }] }), key)).toMatchObject({ missed: 2, missedFlagged: 1 });
  });
  it("separates a flagged miss ('can't tell') from a silent miss", () => {
    const one = [{ infusion_date: "2026-11-02", drug_names: ["doxorubicin", "cyclophosphamide"] }];
    expect(scoreVisionRow(row({ cycles: one }), key)).toMatchObject({ missed: 1, missedFlagged: 0 });
    expect(scoreVisionRow(row({ cycles: one, rejectedDates: 1 }), key)).toMatchObject({ missed: 1, missedFlagged: 1 });
    expect(scoreVisionRow(row({ cycles: one, flags: [{ kind: "date_unsure" }, { kind: "unreadable_drug" }] }), key)).toMatchObject({ missedFlagged: 1 });
  });
  it("fails a drug set that differs", () => {
    const s = scoreVisionRow(row({ cycles: [
      { infusion_date: "2026-11-02", drug_names: ["doxorubicin"] },
      { infusion_date: "2026-11-23", drug_names: ["doxorubicin", "cyclophosphamide"] },
    ] }), key);
    expect(s).toMatchObject({ correct: 2, drugsOk: 1, pass: false });
  });
  it("passes a non-calendar only when the reader rejects with no cycles", () => {
    expect(scoreVisionRow(row({ status: "reject", cycles: [], flags: [{ kind: "not_a_calendar" }] }), "reject").pass).toBe(true);
    // a reject caused by an outage or the daily cap is not a correct rejection
    expect(scoreVisionRow(row({ status: "reject", cycles: [], flags: [{ kind: "ai_unavailable" }] }), "reject").pass).toBe(false);
    const bad = scoreVisionRow(row({}), "reject");
    expect(bad).toMatchObject({ pass: false, wrongAccepted: 2 });
  });
});

describe("totalVision", () => {
  it("adds up files, dates, wrong dates and spend", () => {
    const t = totalVision([
      scoreVisionRow(row({}), key),
      scoreVisionRow(row({ status: "reject", cycles: [], flags: [{ kind: "not_a_calendar" }], usd: 0.002 }), "reject"),
    ]);
    expect(t).toMatchObject({ files: 2, calendarFiles: 1, rejectFiles: 1, rejectsOk: 1, expected: 2, correct: 2, wrongAccepted: 0, filesPassed: 2 });
    expect(t.usd).toBeCloseTo(0.003, 6);
  });
});

describe("saved live run (vision-results.json)", () => {
  const saved = JSON.parse(readFileSync(resolve(__dirname, "vision-results.json"), "utf8")) as { model: string; rows: VisionRowLike[] };
  const answers = JSON.parse(readFileSync(resolve(__dirname, "test-schedules/answers.json"), "utf8")) as Record<string, VisionKey>;
  it("has a row for every image/PDF file with an answer key, and no key string", () => {
    expect(saved.rows.length).toBeGreaterThanOrEqual(15);
    for (const r of saved.rows) expect(answers[r.file], r.file).toBeDefined();
    const imageKeys = Object.keys(answers).filter((f) => /\.(png|jpe?g|pdf)$/i.test(f));
    for (const f of imageKeys) expect(saved.rows.some((r) => r.file === f), `no live result for ${f}`).toBe(true);
    expect(JSON.stringify(saved)).not.toMatch(/sk-ant/);
  });
  it("never let a wrong date through, and never skipped the 'check these' step on a photo", () => {
    const scores = saved.rows.map((r) => scoreVisionRow(r, answers[r.file]!));
    expect(totalVision(scores).wrongAccepted).toBe(0);
    for (const s of scores.filter((x) => !x.isReject)) expect(s.needsCheck, s.file).toBe(true);
  });
});
