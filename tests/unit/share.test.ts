import { describe, expect, it } from "vitest";
import { daysSince, makeShareFragment, openShareFragment, SHARE_TTL_MS } from "@/lib/share/link";
import { isSharedPlan, type SharedPlan } from "@/lib/share/snapshot";

const PLAN: SharedPlan = {
  weeks: [{ days: [{ weekday: 1, state: "low", also: null }, { weekday: 2, state: "chemo", also: "extra" }, { weekday: 3, state: "cant_tell", also: "low" }] }, { days: [{ weekday: 0, state: "none", also: null }] }],
  sample: true,
  clinicLine: "Flu is high in the patient’s area at the last CDC report.",
  more: true,
};
const T0 = Date.UTC(2026, 11, 18);

describe("stateless share link", () => {
  it("opens to exactly the plan that went in, with the made-at and expiry times", async () => {
    const { fragment, expiresAt } = await makeShareFragment(PLAN, T0);
    expect(expiresAt).toBe(T0 + SHARE_TTL_MS);
    const r = await openShareFragment(`#${fragment}`, T0 + 1000);
    expect(r).toEqual({ status: "ok", plan: PLAN, createdAt: T0, expiresAt });
  });
  it("lasts 30 days from the day it was made, then says expired", async () => {
    const { fragment, expiresAt } = await makeShareFragment(PLAN, T0);
    expect((await openShareFragment(fragment, T0 + SHARE_TTL_MS - 1)).status).toBe("ok");
    expect(await openShareFragment(fragment, T0 + SHARE_TTL_MS)).toEqual({ status: "expired", expiresAt });
  });
  it("the plan is locked: none of its words or numbers show in the fragment, and two links for the same plan differ", async () => {
    const a = await makeShareFragment(PLAN, T0);
    const b = await makeShareFragment(PLAN, T0);
    expect(a.fragment).not.toBe(b.fragment);
    const [version, locked] = a.fragment.split(".");
    expect(version).toBe("1");
    expect(Buffer.from(locked!, "base64url").toString("latin1")).not.toMatch(/weeks|sample|clinic|Flu|chemo/i);
    expect(a.fragment).not.toMatch(/[?&=]/);
  });
  it("is short enough for a text message and a QR code", async () => {
    const big: SharedPlan = { ...PLAN, weeks: Array.from({ length: 4 }, () => ({ days: Array.from({ length: 7 }, (_, i) => ({ weekday: i, state: "extra_care" as const, also: "low" as const })) })) };
    const { fragment } = await makeShareFragment(big, T0);
    expect(fragment.length).toBeLessThan(900);
  });
  it("a changed, cut-off, wrong-key or made-up link is just 'bad'", async () => {
    const { fragment } = await makeShareFragment(PLAN, T0);
    const [v, locked, key] = fragment.split(".");
    const other = (await makeShareFragment(PLAN, T0)).fragment.split(".")[2];
    const flipped = `${locked!.slice(0, 20)}${locked![20] === "A" ? "B" : "A"}${locked!.slice(21)}`;
    for (const bad of ["", "#", "x", `${v}.${locked}`, `${v}.${locked}.`, `${v}.${flipped}.${key}`, `${v}.${locked}.${other}`, `2.${locked}.${key}`, `${v}.${locked!.slice(0, -6)}.${key}`, `${fragment}.extra`, "1.!!!.???", "a".repeat(7000)]) {
      expect((await openShareFragment(bad, T0)).status, bad.slice(0, 40)).toBe("bad");
    }
  });
  it("a link whose inside is not a plan is 'bad' (locked with a real key, wrong shape)", async () => {
    const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt"]);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const evil = new TextEncoder().encode(JSON.stringify({ v: 1, c: T0, e: T0 + 99999999, s: 1, l: null, w: ["9x9"] }));
    const locked = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, evil));
    const joined = new Uint8Array(12 + locked.length);
    joined.set(iv); joined.set(locked, 12);
    const raw = new Uint8Array(await crypto.subtle.exportKey("raw", key));
    const frag = `1.${Buffer.from(joined).toString("base64url")}.${Buffer.from(raw).toString("base64url")}`;
    expect((await openShareFragment(frag, T0)).status).toBe("bad");
  });
  it("counts whole days since the link was made", () => {
    expect(daysSince(T0, T0)).toBe(0);
    expect(daysSince(T0, T0 + 3.5 * 24 * 3600 * 1000)).toBe(3);
    expect(daysSince(T0, T0 - 1000)).toBe(0);
  });
});

describe("hostile link contents", () => {
  it("rejects a clinic line with a web address", () => {
    const plan = { weeks: [{ days: [{ weekday: 1, state: "none" as const, also: null }] }], sample: false, more: false, clinicLine: "Visit http://evil.example now" };
    expect(isSharedPlan(plan)).toBe(false);
    expect(isSharedPlan({ ...plan, clinicLine: "x".repeat(401) })).toBe(false);
    expect(isSharedPlan({ ...plan, clinicLine: "Flu is high this week." })).toBe(true);
  });
});

describe("link made in the future", () => {
  it("is bad when it says it was made more than a day ahead", async () => {
    const { fragment } = await makeShareFragment(PLAN, T0 + 3 * 24 * 60 * 60 * 1000);
    expect((await openShareFragment(fragment, T0)).status).toBe("bad");
  });
});
