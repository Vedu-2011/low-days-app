import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { isForecastFree, strayNumbers } from "./helpers";

const ROOT = path.resolve(__dirname, "../..");
const PAGES = ["app/research/page.tsx", "app/data/page.tsx", "app/method/page.tsx"];

describe("page source", () => {
  for (const f of PAGES) {
    it(`${f} has no forecast wording outside a negation`, () => {
      const text = fs.readFileSync(path.join(ROOT, f), "utf8");
      expect(isForecastFree(text)).toEqual([]);
    });
  }
  it("research page prints every number through <N>, not by hand", () => {
    // Only the words a reader sees: JSX text nodes and plain string attributes like alt text.
    const file = path.join(ROOT, "app/research/page.tsx");
    const sf = ts.createSourceFile(file, fs.readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const words: string[] = [];
    const visit = (n: ts.Node) => {
      if (ts.isJsxText(n)) words.push(n.getText());
      if (ts.isJsxAttribute(n) && n.name.getText() === "alt" && n.initializer && ts.isStringLiteral(n.initializer)) words.push(n.initializer.text);
      ts.forEachChild(n, visit);
    };
    visit(sf);
    expect(words.join(" ").length).toBeGreaterThan(2000); // the scan really read the page
    expect(strayNumbers(words.join(" "))).toEqual([]);
  });
});
