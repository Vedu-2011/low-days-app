import { callModel, parseModelJson, ModelError, API_KEY_ENV } from "./model";
import type { DailyCap } from "./dailyCap";
import { readerEn } from "./strings";
import { parseScheduleText } from "./textParser";
import { verifyModelOutput } from "./verify";
import { MAX_IMAGE_BYTES, MAX_TEXT_BYTES, type ReaderFlag, type ReaderInput, type ReaderResult } from "./types";

export interface ReadOptions {
  /** "Today" as YYYY-MM-DD in the person's time zone. The caller supplies it so tests are repeatable. */
  today: string;
  /** Defaults to process.env[ANTHROPIC_API_KEY] (read by name, never logged). Pass "" to force no AI. */
  apiKey?: string;
  fetchImpl?: typeof fetch;
  /** Process-wide daily cap on AI calls. When it is spent, the plain-text answer (if any) is used, else "type your dates". */
  cap?: DailyCap;
}

const AI_DOWN: ReaderFlag = {
  kind: "ai_unavailable",
  detail: "I can't read photos right now. Please type your dates (like 2026-12-15) and the drug names.",
  severity: "check",
};

const AI_CAPPED: ReaderFlag = { kind: "ai_unavailable", detail: readerEn["rd-err-cap"], severity: "check" };

const reject = (flags: ReaderFlag[]): ReaderResult => ({
  status: "reject", cycles: [], flags, careTeamWindow: null, zip: null, feverNote: false, method: "text", rejectedDates: [],
});

const dateSet = (r: ReaderResult): string => r.cycles.map((c) => c.infusion_date).join(",");

/**
 * Photo, PDF or text in; checked cycles out. The photo is only held in memory for this call (never stored).
 * Text that the plain-text parser reads cleanly is not sent to the model at all (no cost, nothing leaves the device).
 */
export async function readCalendar(input: ReaderInput, opts: ReadOptions): Promise<ReaderResult> {
  const apiKey = opts.apiKey ?? process.env[API_KEY_ENV] ?? "";

  if (input.kind === "text") {
    if (new TextEncoder().encode(input.text).length > MAX_TEXT_BYTES) {
      return reject([{ kind: "not_a_calendar", detail: readerEn["rd-err-text-size"], severity: "check" }]);
    }
    const det = parseScheduleText(input.text, opts.today);
    const decided = det.status === "ok" || det.flags.some((f) => f.kind === "unsupported") || !apiKey;
    if (decided) return det;
    return withModel(input, opts, apiKey, det);
  }

  if (Math.floor((input.base64.length * 3) / 4) > MAX_IMAGE_BYTES) {
    return reject([{ kind: "unsupported", detail: "That file is too big. Please use a smaller photo or type your dates.", severity: "check" }]);
  }
  if (!apiKey) return reject([AI_DOWN]);
  return withModel(input, opts, apiKey, null);
}

async function withModel(input: ReaderInput, opts: ReadOptions, apiKey: string, det: ReaderResult | null): Promise<ReaderResult> {
  if (opts.cap && !opts.cap.take(opts.today)) return det ?? reject([AI_CAPPED]);
  try {
    const reply = await callModel(input, { apiKey, ...(opts.fetchImpl ? { fetchImpl: opts.fetchImpl } : {}) });
    const parsed = parseModelJson(reply.text);
    const ai = { ...verifyModelOutput(parsed, input, opts.today), usage: reply.usage };
    if (!det) return ai;
    if (ai.cycles.length === 0) return det; // the model found nothing usable: keep the plain-text answer
    if (det.cycles.length > 0 && dateSet(det) !== dateSet(ai)) {
      return {
        ...ai, status: "needs_check",
        flags: [...ai.flags, { kind: "ai_disagrees", detail: "Two ways of reading your dates did not match. Please check every date.", severity: "check" }],
        careTeamWindow: ai.careTeamWindow ?? det.careTeamWindow, zip: ai.zip ?? det.zip, feverNote: det.feverNote,
      };
    }
    return { ...ai, careTeamWindow: ai.careTeamWindow ?? det.careTeamWindow, zip: ai.zip ?? det.zip, feverNote: det.feverNote, flags: [...det.flags.filter((f) => f.severity === "info"), ...ai.flags] };
  } catch (e) {
    if (e instanceof ModelError && det) return det;
    return det ?? reject([AI_DOWN]);
  }
}
