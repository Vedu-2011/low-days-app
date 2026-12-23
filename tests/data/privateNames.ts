import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * Words that must not appear in this repo or on a page. private-names.json holds them as keyed SHA-256 (HMAC). A plain
 * hash of a short word can be guessed in seconds, so the key and the readable list stay outside git, on the maker's
 * computers. Without the key nothing can be checked: the file scan shows as skipped and the page checks print a warning.
 *
 * To change the list: edit private-names.txt (one entry per line), then
 *   UPDATE_PRIVATE_NAMES=1 npx vitest run -c tests/data/vitest.config.ts private-names
 */
const LOCAL = path.join(process.env.CT_DATA_ROOT ?? path.join(os.homedir(), "Hackathons", "_data", "codethecure"), "data");
const readLocal = (name: string) => {
  const p = path.join(LOCAL, name);
  return fs.existsSync(p) ? fs.readFileSync(p, "utf8").trim() : null;
};
export const HASH_FILE = path.join(__dirname, "private-names.json");
export const MAX_WORDS = 3;

const key = readLocal("private-names.key");
export const canCheck = key !== null;
/** Keyed hash of a made-up phrase. An empty or wrong key would find nothing and look clean, so it stops the tests instead. */
const KEY_CHECK = "f4c0936b99788c0f75773078d3dad3e7f35b559134edf3f65b8099a149e3768c";
if (key !== null && crypto.createHmac("sha256", key).update("low days key check").digest("hex") !== KEY_CHECK) {
  throw new Error("private-names.key is empty or not the right key, so private names can't be checked.");
}
if (!canCheck) console.warn("private-names.key is not on this computer, so private names are NOT checked in this run.");

export const keyedHash = (s: string, k = key ?? "") => crypto.createHmac("sha256", k).update(s).digest("hex");

/** The same phrases come up in many files, so each one is hashed once. */
const cache = new Map<string, string>();
function cachedHash(phrase: string, k: string): string {
  const id = `${k}|${phrase}`;
  let h = cache.get(id);
  if (!h) cache.set(id, (h = keyedHash(phrase, k)));
  return h;
}

/** Undo the ways a name can hide in source text: \n and \u00fc escapes, &uuml; and &#252; entities. */
const unescapeText = (text: string) => text
  .replace(/\\u\{?([0-9a-f]{4,6})\}?/gi, (all, h: string) => (parseInt(h, 16) <= 0x10ffff ? String.fromCodePoint(parseInt(h, 16)) : all))
  .replace(/\\[nrtbfv]/g, " ")
  .replace(/(?:%[0-9a-f]{2})+/gi, (all) => { try { return decodeURIComponent(all); } catch { return all; } })
  .replace(/[\u00ad\u200b-\u200d\u2060\ufeff]/g, "")                  // invisible characters inside a word
  .replace(/&([a-z])(?:uml|acute|grave|circ|tilde|cedil|ring|slash|caron);/gi, "$1")
  .replace(/&#(x?)([0-9a-f]{1,6});/gi, (all, x: string, n: string) => {
    const code = parseInt(n, x ? 16 : 10);
    return code <= 0x10ffff ? String.fromCodePoint(code) : all;
  });

/** "Dr. José Pérez-Gil" -> ["dr", "jose", "perez", "gil"], so case, accents and hyphens can't hide a name. */
export const words = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().split(/[^\p{L}]+/u).filter(Boolean);

const camelSplit = (text: string) => text.replace(/(\p{Ll})(\p{Lu})/gu, "$1 $2");

/** The readable list, as entries of plain words. null when it is not on this computer. */
export function localEntries(): string[] | null {
  return readLocal("private-names.txt")?.split(/\r?\n/).map((l) => words(l).join(" ")).filter(Boolean) ?? null;
}

export const readBanned = (): ReadonlySet<string> => new Set(JSON.parse(fs.readFileSync(HASH_FILE, "utf8")) as string[]);
const BANNED = readBanned();

/** Short hash labels of private names found in the text (never the name, so test logs stay clean too). Empty = good. */
export function privateNamesIn(text: string, banned: ReadonlySet<string> = BANNED, k = key): string[] {
  if (k === null) return [];
  const plain = unescapeText(text);
  const phrases = new Set<string>();
  for (const w of [words(plain), words(camelSplit(plain))]) {
    for (const list of [w, w.filter((x) => x.length > 1)]) {          // the second one skips middle initials
      for (let i = 0; i < list.length; i++) {
        for (let n = 1; n <= MAX_WORDS && i + n <= list.length; n++) phrases.add(list.slice(i, i + n).join(" "));
      }
    }
  }
  return [...phrases].map((p) => cachedHash(p, k)).filter((h) => banned.has(h)).map((h) => `name#${h.slice(0, 8)}`);
}
