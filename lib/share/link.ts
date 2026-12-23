import { isSharedPlan, STATES, type SharedPlan } from "./snapshot";

/**
 * A share link with no server storage. The browser packs the helper view (weekday names and marks only, see snapshot.ts)
 * into a small string, locks it with AES-GCM (WebCrypto) using a random key, and puts "version.lockedPlan.key" in the part of the
 * address after the "#". Browsers never send that part to a server, so the host never sees the plan, the key or the expiry.
 * The helper page unlocks it in the helper's browser. The link IS the plan: anyone who has the whole link can read it until it
 * expires, and nothing on a server can turn it off.
 */
const MS_PER_DAY = 24 * 60 * 60 * 1000;
export const SHARE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const LINK_VERSION = "1";
const IV_BYTES = 12;
const KEY_BITS = 256;
/** Nobody's plan needs more than this; it keeps a crafted address from making the page chew on a huge string. */
const MAX_FRAGMENT_CHARS = 6000;
const ALSO = [null, "extra", "low"] as const;

interface Packed { v: 1; c: number; e: number; s: 0 | 1; l: string | null; w: string[]; /** 1 = more marked days come later. Links made before Dec 23 do not have it. */ m?: 0 | 1 }
export interface OpenedShare { plan: SharedPlan; createdAt: number; expiresAt: number }
export type OpenResult = ({ status: "ok" } & OpenedShare) | { status: "expired"; expiresAt: number } | { status: "bad" };

const subtle = () => globalThis.crypto.subtle;

function toB64Url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromB64Url(text: string): Uint8Array<ArrayBuffer> {
  if (!/^[A-Za-z0-9_-]+$/.test(text)) throw new Error("bad base64url");
  const pad = text.length % 4 === 0 ? "" : "=".repeat(4 - (text.length % 4));
  const bin = atob(text.replace(/-/g, "+").replace(/_/g, "/") + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

/** One day = three digits: weekday 0-6, mark number, and "also" number. */
function pack(plan: SharedPlan, createdAt: number, expiresAt: number): Packed {
  const w = plan.weeks.map((wk) => wk.days.map((d) => `${d.weekday}${STATES.indexOf(d.state)}${ALSO.indexOf(d.also)}`).join(","));
  return { v: 1, c: createdAt, e: expiresAt, s: plan.sample ? 1 : 0, l: plan.clinicLine, w, m: plan.more ? 1 : 0 };
}
function unpack(p: Packed): OpenedShare | null {
  const weeks = p.w.map((wk) => ({
    days: wk.split(",").map((t) => ({ weekday: Number(t[0]), state: STATES[Number(t.slice(1, -1))] as SharedPlan["weeks"][number]["days"][number]["state"], also: ALSO[Number(t.slice(-1))] ?? null })),
  }));
  const plan: SharedPlan = { weeks, sample: p.s === 1, clinicLine: p.l, more: p.m === 1 };
  return isSharedPlan(plan) ? { plan, createdAt: p.c, expiresAt: p.e } : null;
}

/** Makes the part of the link after "#". Returns it with the expiry time that is locked inside. */
export async function makeShareFragment(plan: SharedPlan, now = Date.now()): Promise<{ fragment: string; expiresAt: number }> {
  const expiresAt = now + SHARE_TTL_MS;
  const key = await subtle().generateKey({ name: "AES-GCM", length: KEY_BITS }, true, ["encrypt"]);
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const data = new TextEncoder().encode(JSON.stringify(pack(plan, now, expiresAt)));
  const locked = new Uint8Array(await subtle().encrypt({ name: "AES-GCM", iv }, key, data));
  const joined = new Uint8Array(IV_BYTES + locked.length);
  joined.set(iv, 0);
  joined.set(locked, IV_BYTES);
  const rawKey = new Uint8Array(await subtle().exportKey("raw", key));
  return { fragment: `${LINK_VERSION}.${toB64Url(joined)}.${toB64Url(rawKey)}`, expiresAt };
}

/** Reads what a helper's browser got after the "#". A wrong, cut-off or changed link is just "bad". */
export async function openShareFragment(fragment: string, now = Date.now()): Promise<OpenResult> {
  const text = fragment.startsWith("#") ? fragment.slice(1) : fragment;
  if (!text || text.length > MAX_FRAGMENT_CHARS) return { status: "bad" };
  try {
    const [version, lockedText, keyText, ...extra] = text.split(".");
    if (version !== LINK_VERSION || !lockedText || !keyText || extra.length) return { status: "bad" };
    const joined = fromB64Url(lockedText);
    if (joined.length <= IV_BYTES) return { status: "bad" };
    const key = await subtle().importKey("raw", fromB64Url(keyText), { name: "AES-GCM" }, false, ["decrypt"]);
    const clear = await subtle().decrypt({ name: "AES-GCM", iv: joined.slice(0, IV_BYTES) }, key, joined.slice(IV_BYTES));
    const packed = JSON.parse(new TextDecoder().decode(clear)) as Packed;
    if (packed.v !== 1 || !Number.isFinite(packed.c) || !Number.isFinite(packed.e) || !Array.isArray(packed.w) || !packed.w.every((x) => typeof x === "string")) return { status: "bad" };
    const opened = unpack(packed);
    if (!opened) return { status: "bad" };
    if (opened.expiresAt - opened.createdAt > SHARE_TTL_MS || opened.createdAt > now + MS_PER_DAY) return { status: "bad" };
    if (opened.expiresAt <= now) return { status: "expired", expiresAt: opened.expiresAt };
    return { status: "ok", ...opened };
  } catch {
    return { status: "bad" };
  }
}

/** Whole days since the link was made. */
export const daysSince = (createdAt: number, now = Date.now()) => Math.max(0, Math.floor((now - createdAt) / MS_PER_DAY));
