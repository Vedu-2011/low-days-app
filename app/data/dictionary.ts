import fs from "node:fs";
import path from "node:path";

export interface DictionarySection { heading: string; intro: string[]; rows: [string, string][] }

const clean = (s: string) => s.replace(/`/g, "").trim();

/** Reads public-data/research/DATA-DICTIONARY.md into sections of "column / meaning" rows. */
export function readDictionary(): { title: string; sections: DictionarySection[] } {
  const text = fs.readFileSync(path.join(process.cwd(), "public-data", "research", "DATA-DICTIONARY.md"), "utf8");
  const lines = text.split(/\r?\n/);
  const title = clean((lines.find((l) => l.startsWith("# ")) ?? "").slice(2));
  const sections: DictionarySection[] = [];
  let cur: DictionarySection | null = null;
  for (const line of lines) {
    if (line.startsWith("## ")) { cur = { heading: clean(line.slice(3)), intro: [], rows: [] }; sections.push(cur); continue; }
    if (!cur) continue;
    if (line.startsWith("|")) {
      const cells = line.split("|").slice(1, -1).map(clean);
      if (cells.length < 2 || /^-+$/.test(cells[0]) || cells[0] === "Column") continue;
      cur.rows.push([cells[0], cells.slice(1).join(" | ")]);
    } else if (line.trim()) cur.intro.push(clean(line));
  }
  return { title, sections };
}
