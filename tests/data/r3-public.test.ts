import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const DIR = path.resolve(__dirname, "../../public-data/research");
const DOCS = fs.readdirSync(DIR).filter((n) => n.endsWith(".md"));
// Words that only make sense inside the build: lane names, planner talk, private file names, who is waiting on whom.
const INTERNAL = [/\bct[0-9]\b/i, /\bPREP\b/, /\bplanner\b/i, /Vedhanth/, /_data\//, /\.py\b/, /BACKTEST-EXPLORE/, /METHOD-NOTES/, /pipeline\//, /\bthe job\b/i];

describe("the public data pack carries no private notes (R3 source check F3)", () => {
  for (const name of DOCS) {
    it(`${name} has no lane names, private file names or planner talk`, () => {
      const text = fs.readFileSync(path.join(DIR, name), "utf8");
      for (const re of INTERNAL) expect(text, `${name} matches ${re}`).not.toMatch(re);
    });
    it(`${name} speaks as one person ("I"), not "we"`, () => {
      const text = fs.readFileSync(path.join(DIR, name), "utf8");
      expect(text).not.toMatch(/\b(we|our)\b/i);
    });
  }
  it("LICENSE-AND-CREDITS says plainly that WastewaterSCAN must be contacted for research use", () => {
    const text = fs.readFileSync(path.join(DIR, "LICENSE-AND-CREDITS.md"), "utf8");
    expect(text).toMatch(/required to contact them/);
  });
});
