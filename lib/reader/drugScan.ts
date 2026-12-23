import { findRegimen, matchDrug, type DrugMatch } from "./vendor";

export const GROWTH_SHOT_DRUGS: ReadonlySet<string> = new Set(["filgrastim", "pegfilgrastim"]);

export interface DrugScan {
  /** Generic names found, in the order they appear (regimen drugs first). */
  drugs: string[];
  /** Spelling guesses the person must confirm: { written, generic }. */
  guesses: { written: string; generic: string }[];
  /** Words that look like a drug written wrong or with a stray space: asked about, never matched. */
  unclear: string[];
  regimen: string | null;
  growthShot: boolean;
}

const TOKEN = /[A-Za-z][A-Za-z0-9'-]*|\d+-?FU|5-?fu/gi;

/** Reads every drug, brand, nickname and regimen written in one piece of text. */
export function scanDrugs(text: string): DrugScan {
  const found: string[] = [];
  const guesses: DrugScan["guesses"] = [];
  const unclear: string[] = [];
  let growthShot = false;
  const push = (g: string) => { if (!found.includes(g)) found.push(g); };

  const regimen = findRegimen(text);
  if (regimen) regimen.drugs.forEach(push);

  const tokens = [...text.matchAll(TOKEN)].map((m) => m[0]);
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i]!;
    const next = tokens[i + 1];
    if (next) {
      const pair = matchDrug(`${tok} ${next}`);
      if (pair.status !== "none") { take(pair); i++; continue; } // "red devil", "folinic acid", "5 fu"
    }
    const single = matchDrug(tok);
    if (single.status !== "none") { take(single); continue; }
    if (next && /^[A-Za-z]{3,}$/.test(tok) && /^[A-Za-z]{3,}$/.test(next) && matchDrug(tok + next).status !== "none") {
      unclear.push(`${tok} ${next}`); // "oxali platin": RxNorm does not resolve it, so we ask
    }
  }

  function take(m: DrugMatch): void {
    const g = m.generic!;
    if (g === "filgrastim" || g === "pegfilgrastim") { growthShot = true; return; }
    push(g);
    if (m.needsConfirm) guesses.push({ written: m.input, generic: g });
  }

  return { drugs: found, guesses, unclear, regimen: regimen?.name ?? null, growthShot };
}
