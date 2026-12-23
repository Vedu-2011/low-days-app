import { describe, expect, it, vi, afterEach } from "vitest";
import { handleReadRequest } from "@/lib/reader/handleRequest";
import { createRateLimiter, clientKey, RATE_MAX } from "@/lib/reader/rateLimit";
import { sniffMediaType } from "@/lib/reader/sniff";
import { MAX_IMAGE_BYTES } from "@/lib/reader/types";

const TODAY = "2026-12-18";
const URL_ = "http://localhost/api/read-calendar";
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

const deps = (extra: Partial<Parameters<typeof handleReadRequest>[1]> = {}) => ({
  limiter: createRateLimiter(), today: () => TODAY, readOpts: { apiKey: "" }, ...extra,
});
const post = (body: BodyInit, headers: HeadersInit = {}) => new Request(URL_, { method: "POST", body, headers });
function textForm(text: string) { const f = new FormData(); f.set("text", text); return post(f); }
function fileForm(bytes: Uint8Array, name = "cal.png", type = "image/png") {
  const f = new FormData(); f.set("file", new File([bytes as BlobPart], name, { type })); return post(f);
}

afterEach(() => vi.restoreAllMocks());

describe("/api/read-calendar", () => {
  it("reads typed dates with no API key at all", async () => {
    const res = await handleReadRequest(textForm("FOLFOX every 2 weeks\nDec 15 2026\nDec 29 2026"), deps());
    const j = await res.json();
    expect(res.status).toBe(200);
    expect(j.status).toBe("ok");
    expect(j.cycles.map((c: { infusion_date: string }) => c.infusion_date)).toEqual(["2026-12-15", "2026-12-29"]);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("accepts JSON {text} too", async () => {
    const res = await handleReadRequest(post(JSON.stringify({ text: "carboplatin Dec 15 2026" }), { "content-type": "application/json" }), deps());
    expect((await res.json()).cycles).toHaveLength(1);
  });

  it.each([
    ["a grocery list", "milk\neggs\nbread\nbananas\nrice\nDec 20 pick up cake"],
    ["a recipe", "Pancakes: 2 cups flour, 1 egg, 1 cup milk. Mix and fry. Serves 4. Made on Dec 24 2026."],
  ])("rejects %s with a friendly line", async (_n, text) => {
    const res = await handleReadRequest(textForm(text), deps());
    const j = await res.json();
    expect(j.status).toBe("reject");
    expect(j.cycles).toEqual([]);
    expect(j.message).toMatch(/type your dates|chemo/i);
  });

  it("a photo with no key says 'type your dates' (not a crash)", async () => {
    const res = await handleReadRequest(fileForm(PNG), deps());
    const j = await res.json();
    expect(j.status).toBe("reject");
    expect(j.message).toMatch(/type your dates/i);
    expect(j.flags[0].kind).toBe("ai_unavailable");
  });

  it("a photo with a key goes to the model once and code re-checks the dates", async () => {
    const reply = JSON.stringify({
      is_chemo_calendar: true, unsupported: null, care_team_low_days: null, zip: null,
      cycles: [{ drugs: ["oxaliplatin"], date_as_written: "Dec 15, 2026", date_iso: "2026-12-15", year_written: true }],
    });
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ content: [{ type: "text", text: reply }], usage: { input_tokens: 5, output_tokens: 5 } }), { status: 200 })) as unknown as typeof fetch;
    const res = await handleReadRequest(fileForm(PNG), deps({ readOpts: { apiKey: "test-key-not-real", fetchImpl } }));
    const j = await res.json();
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    // Photos always ask the person to check: a real, in-range date is kept, and the flag says it came from a photo.
    expect(j.status).toBe("needs_check");
    expect(j.cycles.map((c: { infusion_date: string }) => c.infusion_date)).toEqual(["2026-12-15"]);
    expect(j.flags.some((f: { kind: string }) => f.kind === "date_unsure")).toBe(true);
    expect(JSON.stringify(j)).not.toContain("test-key-not-real");
  });

  it("rejects a file that is not PNG/JPG/PDF even if it says it is", async () => {
    const res = await handleReadRequest(fileForm(new TextEncoder().encode("#!/bin/sh\nrm things"), "cal.png", "image/png"), deps());
    expect(res.status).toBe(415);
    expect((await res.json()).message).toMatch(/type your dates/i);
  });

  it("rejects a file over 8 MB", async () => {
    const res = await handleReadRequest(fileForm(new Uint8Array(MAX_IMAGE_BYTES + 1).fill(1)), deps());
    expect(res.status).toBe(413);
  });

  it("rejects a declared body that is too big before reading it", async () => {
    const res = await handleReadRequest(post("x", { "content-length": String(50 * 1024 * 1024), "content-type": "text/plain" }), deps());
    expect(res.status).toBe(413);
  });

  it("a streamed body with no content-length is cut off at the cap", async () => {
    let sent = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(c) { if (sent > 12 * 1024 * 1024) { c.close(); return; } sent += 1024 * 1024; c.enqueue(new Uint8Array(1024 * 1024)); },
    });
    const req = new Request(URL_, { method: "POST", body: stream, headers: { "content-type": "multipart/form-data; boundary=x" }, duplex: "half" } as RequestInit);
    const res = await handleReadRequest(req, deps());
    expect(res.status).toBe(413);
    expect(sent).toBeLessThan(12 * 1024 * 1024); // it stopped reading early
  });

  it("a picture over 5 MB is 'too big' here, not a confusing model error; a PDF may be bigger", async () => {
    const big = new Uint8Array(5 * 1024 * 1024 + 10); big.set(PNG);
    expect((await handleReadRequest(fileForm(big), deps())).status).toBe(413);
    const pdf = new Uint8Array(6 * 1024 * 1024); pdf.set(new TextEncoder().encode("%PDF-1.7"));
    expect((await handleReadRequest(fileForm(pdf, "c.pdf", "application/pdf"), deps())).status).toBe(200); // no key → friendly reject JSON, not 413
  });

  it("rejects too much text and empty input", async () => {
    expect((await handleReadRequest(textForm("a".repeat(21 * 1024)), deps())).status).toBe(413);
    expect((await handleReadRequest(textForm("   "), deps())).status).toBe(400);
  });

  it("rate-limits one IP and lets another through", async () => {
    const d = deps();
    const mk = (ip: string) => post(new URLSearchParams({ x: "1" }), { "x-forwarded-for": ip, "content-type": "application/json" });
    for (let i = 0; i < RATE_MAX; i++) await handleReadRequest(mk("203.0.113.9"), d);
    const blocked = await handleReadRequest(mk("203.0.113.9"), d);
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await blocked.json()).message).toMatch(/type your dates/i);
    expect((await handleReadRequest(textForm("FOLFOX Dec 15 2026"), { ...d, limiter: d.limiter })).status).not.toBe(429); // unknown IP bucket is separate
  });

  it("never logs or echoes the document text", async () => {
    const secret = "Jane Q Patient 555-0100 FOLFOX Dec 15 2026";
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}));
    const res = await handleReadRequest(textForm(secret), deps());
    const out = await res.text();
    for (const s of spies) expect(JSON.stringify(s.mock.calls)).not.toContain("Jane");
    expect(out).not.toContain("Jane");
  });
});

describe("rate limiter + sniffing", () => {
  it("frees up after the window", () => {
    const l = createRateLimiter(2, 1000);
    expect(l.hit("a", 0).ok).toBe(true);
    expect(l.hit("a", 1).ok).toBe(true);
    expect(l.hit("a", 2).ok).toBe(false);
    expect(l.hit("a", 1500).ok).toBe(true);
  });
  it("uses the address the nearest proxy added (the last one), not what the caller typed", () => {
    expect(clientKey(new Headers({ "x-forwarded-for": "6.6.6.6, 1.2.3.4" }))).toBe("1.2.3.4");
    expect(clientKey(new Headers())).toBe("unknown");
    expect(clientKey(new Headers({ "x-forwarded-for": "x".repeat(5000) })).length).toBeLessThanOrEqual(64);
  });
  it("forgets the oldest address, not everyone, when it is full", () => {
    const l = createRateLimiter(1, 60_000);
    l.hit("keep", 1);
    for (let i = 0; i < 5100; i++) l.hit(`ip-${i}`, 2 + i);
    expect(l.hit("ip-5099", 6000).ok).toBe(false); // a recent address is still counted
  });
  it("knows PNG, JPEG and PDF by their first bytes", () => {
    expect(sniffMediaType(PNG)).toBe("image/png");
    expect(sniffMediaType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(sniffMediaType(new TextEncoder().encode("%PDF-1.7"))).toBe("application/pdf");
    expect(sniffMediaType(new TextEncoder().encode("GIF89a"))).toBeNull();
  });
});
