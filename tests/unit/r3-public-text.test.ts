import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { RULES } from "@/lib/rules";
import { privateNamesIn } from "../data/privateNames";

const ROOT = process.cwd();

describe("R3: nothing internal on a public page", () => {
  it("no rule's public note names a planner, a lane, a job or an expert", () => {
    for (const r of RULES) {
      const note = `${r.decision ?? ""}`;
      expect(note, r.id).not.toMatch(/planner|\bct[1-9]\b|\bjob\b|EXPERT|expert advice|permission to quote/i);
      expect(privateNamesIn(note), r.id).toEqual([]);
    }
  });

  it("the household flu rule links the CDC 'Flu and Cancer' page that carries its quote", () => {
    const r = RULES.find((x) => x.id === "pre-household-flu-cdc")!;
    expect(r.source_url).toBe("https://www.cdc.gov/flu/highrisk/flu-cancer.html");
  });

  it("no source link relies on the moved cancer.org addresses", () => {
    for (const f of ["lib/rules/data/rules.json", "lib/rules/data/extra_week.json"]) {
      expect(fs.readFileSync(path.join(ROOT, f), "utf8"), f).not.toContain("managing-cancer/side-effects/low-blood-counts");
    }
  });
});
