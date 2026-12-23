import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { canCheck, HASH_FILE, keyedHash, localEntries, MAX_WORDS, privateNamesIn, readBanned } from "./privateNames";

const REPO = path.resolve(__dirname, "../..");
const TEXT = /\.(tsx?|[mc]?js|json|jsonl|md|css|csv|html|py|sh|txt|svg|ya?ml)$/;
// Files full of US county names, which are also surnames.
const COUNTY_DATA = /^public-data\/(levels|snapshot|sample)\/|^public-data\/.*\.csv$|^public-data\/zip-county\.json$|^package-lock\.json$/;

describe("people who have not said yes are not named", () => {
  const KEY = "test-key";
  const banned = new Set(["jose madeup example", "zmadeupname"].map((n) => keyedHash(n, KEY)));   // made-up names

  it.each([
    ["case, accents, hyphens, line breaks", "Thanks to Dr. JOSÉ\n Madeup-Example, who"],
    ["a middle initial", "Jose Q. Madeup Example"],
    ["an escaped new line", String.raw`"Thanks to\nzmadeupname"`],
    ["a unicode escape", String.raw`"Jos\u00e9 Madeup Example"`],
    ["an HTML entity", "Jos&eacute; Madeup Example"],
    ["a numeric entity", "Jos&#233; Madeup Example"],
    ["camelCase", "const drZmadeupnameQuote = 1"],
    ["a file name", "docs/zmadeupname-375.png"],
    ["a web address", "/people/Jos%C3%A9-Madeup-Example"],
    ["an invisible hyphen", "zmade\u00adupname"],
    ["an email", "zmadeupname@example.org"],
  ])("finds a name through %s", (_, text) => expect(privateNamesIn(text, banned, KEY)).toHaveLength(1));

  it("leaves other text alone", () => {
    expect(privateNamesIn("Jose went to the example clinic", banned, KEY)).toEqual([]);
  });

  it.skipIf(!localEntries() || !canCheck)("the committed hashes match the list outside git", () => {
    const entries = localEntries()!;
    expect(entries.filter((e) => e.split(" ").length > MAX_WORDS).length, "entries too long to ever match").toBe(0);
    const want = [...new Set(entries.map((e) => keyedHash(e)))].sort();
    if (process.env.UPDATE_PRIVATE_NAMES) fs.writeFileSync(HASH_FILE, JSON.stringify(want, null, 1) + "\n");
    expect(JSON.parse(fs.readFileSync(HASH_FILE, "utf8"))).toEqual(want);
  });

  it.skipIf(!canCheck)("no tracked file has a private name, in its text or its file name", () => {
    const files = execFileSync("git", ["ls-files", "-z"], { cwd: REPO, encoding: "utf8" }).split("\0").filter(Boolean);
    const text = files.filter((f) => TEXT.test(f) && !COUNTY_DATA.test(f) && fs.existsSync(path.join(REPO, f)));
    expect(text.length).toBeGreaterThan(100);
    const banned = readBanned();          // read again: the test above may have just updated the list
    const hits = [
      ...privateNamesIn(files.join("\n"), banned).map((h) => `a file name: ${h}`),
      ...text.flatMap((f) => privateNamesIn(fs.readFileSync(path.join(REPO, f), "utf8"), banned).map((h) => `${f}: ${h}`)),
    ];
    expect(hits).toEqual([]);
  }, 90_000);
});
