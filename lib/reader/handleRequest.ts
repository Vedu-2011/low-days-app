import { readCalendar, type ReadOptions } from "./readCalendar";
import { createRateLimiter, clientKey, type RateLimiter } from "./rateLimit";
import { createDailyCap, type DailyCap } from "./dailyCap";
import { sniffMediaType } from "./sniff";
import { MAX_IMAGE_BYTES, MAX_TEXT_BYTES, type ReaderFlag, type ReaderInput, type ReaderResult } from "./types";
import { readerEn } from "./strings";

/** Form fields (multipart) or JSON {text}. Headers + multipart framing add a little on top of the file. */
const MAX_BODY_BYTES = MAX_IMAGE_BYTES + 256 * 1024;
/** The Anthropic API takes pictures up to about 5 MB; a bigger one would fail there with a confusing error, so say "too big" here. */
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

/** Reads the body with a running count and stops as soon as it is over the cap (a lying or missing content-length cannot get past this). */
async function readCapped(req: Request, max: number): Promise<Uint8Array | null> {
  if (!req.body) return new Uint8Array(0);
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) { await reader.cancel().catch(() => {}); return null; }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) { out.set(c, at); at += c.byteLength; }
  return out;
}

export interface HandlerDeps {
  limiter: RateLimiter;
  today: () => string;
  /** Passed straight to the reader (tests pass a fake fetch and a key). */
  readOpts?: Pick<ReadOptions, "apiKey" | "fetchImpl">;
  /** Daily cap on AI calls for the whole server process. Defaults to the shared one. */
  cap?: DailyCap;
}

export const sharedLimiter = createRateLimiter();
export const sharedCap = createDailyCap();

export interface ApiBody {
  status: ReaderResult["status"];
  cycles: ReaderResult["cycles"];
  flags: ReaderFlag[];
  careTeamWindow: ReaderResult["careTeamWindow"];
  zip: ReaderResult["zip"];
  feverNote: boolean;
  rejectedDates: ReaderResult["rejectedDates"];
  /** "Today" as the server used it (Pacific), so the page can pick the right dates to show. */
  today: string;
  method: ReaderResult["method"];
  /** One friendly sentence, only when something went wrong. Ends in "type your dates" where that is the way out. */
  message?: string;
}

function fail(status: number, message: string, kind: ReaderFlag["kind"], headers?: HeadersInit): Response {
  const body: ApiBody = {
    status: "reject", cycles: [], flags: [{ kind, detail: message, severity: "check" }],
    careTeamWindow: null, zip: null, feverNote: false, rejectedDates: [], today: "", method: "text", message,
  };
  return Response.json(body, { status, headers: { "cache-control": "no-store", ...headers } });
}

async function readInput(req: Request): Promise<ReaderInput | Response> {
  const type = req.headers.get("content-type") ?? "";
  if (!type.includes("application/json") && !type.includes("multipart/form-data")) return fail(415, readerEn["rd-err-type"], "unsupported");
  const bytes = await readCapped(req, MAX_BODY_BYTES);
  if (!bytes) return fail(413, readerEn["rd-err-size"], "unsupported");
  try {
    if (type.includes("application/json")) {
      const j = JSON.parse(new TextDecoder().decode(bytes)) as { text?: unknown };
      return { kind: "text", text: typeof j.text === "string" ? j.text : "" };
    }
    if (type.includes("multipart/form-data")) {
      const form = await new Response(bytes as BodyInit, { headers: { "content-type": type } }).formData();
      const file = form.get("file");
      if (file instanceof File && file.size > 0) {
        if (file.size > MAX_IMAGE_BYTES) return fail(413, readerEn["rd-err-size"], "unsupported");
        const fileBytes = new Uint8Array(await file.arrayBuffer());
        const mediaType = sniffMediaType(fileBytes);
        if (!mediaType) return fail(415, readerEn["rd-err-type"], "unsupported");
        if (mediaType !== "application/pdf" && file.size > MAX_PHOTO_BYTES) return fail(413, readerEn["rd-err-size"], "unsupported");
        return { kind: "image", mediaType, base64: Buffer.from(fileBytes).toString("base64") };
      }
      const text = form.get("text");
      return { kind: "text", text: typeof text === "string" ? text : "" };
    }
  } catch {
    return fail(400, readerEn["rd-err-empty"], "not_a_calendar");
  }
  return fail(415, readerEn["rd-err-type"], "unsupported");
}

/**
 * The whole endpoint, without Next in it so tests can call it. It never logs the body, the text or the
 * photo bytes, and never writes them anywhere: they live in memory for this one call.
 */
export async function handleReadRequest(req: Request, deps: HandlerDeps): Promise<Response> {
  const rate = deps.limiter.hit(clientKey(req.headers));
  if (!rate.ok) return fail(429, readerEn["rd-err-busy"], "unsupported", { "retry-after": String(rate.retryAfterSec) });

  const declared = Number(req.headers.get("content-length") ?? "0");
  if (declared > MAX_BODY_BYTES) return fail(413, readerEn["rd-err-size"], "unsupported");

  const input = await readInput(req);
  if (input instanceof Response) return input;
  if (input.kind === "text") {
    if (input.text.trim() === "") return fail(400, readerEn["rd-err-empty"], "not_a_calendar");
    if (new TextEncoder().encode(input.text).length > MAX_TEXT_BYTES) return fail(413, readerEn["rd-err-text-size"], "not_a_calendar");
  }

  const today = deps.today();
  let result: ReaderResult;
  try {
    result = await readCalendar(input, { today, cap: deps.cap ?? sharedCap, ...deps.readOpts });
  } catch {
    // A fixed line only. Never the error object: it could carry the document text.
    console.error("read-calendar: reader failed");
    return fail(500, readerEn["rd-err-net"], "ai_unavailable");
  }

  const body: ApiBody = {
    status: result.status, cycles: result.cycles, flags: result.flags, careTeamWindow: result.careTeamWindow,
    zip: result.zip, feverNote: result.feverNote, rejectedDates: result.rejectedDates, today, method: result.method,
  };
  if (result.status === "reject") {
    body.message = result.flags.find((f) => f.severity === "check")?.detail ?? readerEn["rd-err-notcal"];
  }
  return Response.json(body, { headers: { "cache-control": "no-store" } });
}
