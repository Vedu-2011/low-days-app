import { matchDrug, splitRegimen } from "../rules/matcher";

export interface DrugReading {
  /** Generic names. Unknown words are kept here when nothing matched, so the day logic knows it does not know the drug. */
  drug_names: string[];
  regimen?: string;
  /** Words that are not a drug or plan the app knows. Any word here means "I don't know all your drugs" on the plan. */
  unmatched: string[];
  hasOxaliplatin: boolean;
}

const NOTHING_TYPED = "chemo";
/** Words people write around a drug name that are not a drug. */
const FILLER = new Set(("a an the my on of in for to at am i im is it take taking get getting got have having start started starting then plus and with " +
  "chemo chemotherapy treatment therapy infusion infusions drug drugs med meds medicine plan regimen protocol iv oral pill pills " +
  "cycle cycles round rounds dose doses day days week weeks weekly month months monthly every each once twice daily time times " +
  "x mg mcg g ml m2 mg/m2 auc").split(" "));
const AMOUNT = /^[#x]?\d+([.,]\d+)?(x|st|nd|rd|th|mg|mcg|g|ml|m2|w|wk|wks|d|h|hr|hrs)?$/i;
const JOINERS = /\s*[+/&()]\s*|\s+(?:and|with|plus|then)\s+/i;
/** "no Neulasta", "FOLFOX without oxaliplatin": the words after these are never read as a drug the person gets. */
const NOT_THIS = /(?:^|\s)(?:no|not|without|w\/o|never|stop|stopped|off)(?:\s|$)/i;

/** "7+3" is a leukemia plan the app does not know. Read as plain amounts it would vanish without a word. */
const NUMBER_PLAN = /\b\d+\s*\+\s*\d+\b/;
/** Other ways to write the three platinum drugs: cisplatino, cisplatinum, cis-platinum. A space ("oxali platin") stays unknown, like in the matcher. */
const PLATINUM_NAMES = /\b(cis|carbo|oxali)-?platin(?:o|um)?\b/gi;

const trimEdges = (s: string) => s.replace(/^[\s\-–—:.]+|[\s\-–—:.]+$/g, "");
const realWords = (s: string) => s.split(/\s+/).map(trimEdges).filter((w) => w && !FILLER.has(w.toLowerCase()) && !AMOUNT.test(w));

/**
 * Typed drug words or a plan name ("FOLFOX, oxalyplatin", "TC + Neulasta") → generic names. Every word is looked at: one the
 * app does not know goes to `unmatched`. A close-spelling guess is never accepted silently: it counts as unmatched.
 */
export function readDrugText(text: string): DrugReading {
  const drugs = new Set<string>();
  const unmatched: string[] = [];
  let regimen: string | undefined;
  const known = (s: string): boolean => {
    const m = matchDrug(s.replace(PLATINUM_NAMES, "$1platin"));
    if (!m.generic || m.needsConfirm) return false;
    drugs.add(m.generic);
    return true;
  };

  function read(raw: string): void {
    const piece = trimEdges(raw);
    if (!piece || known(piece)) return;
    const plan = NUMBER_PLAN.exec(piece);
    if (plan) { unmatched.push(plan[0].replace(/\s/g, "")); read(piece.slice(0, plan.index)); read(piece.slice(plan.index + plan[0].length)); return; }
    const no = NOT_THIS.exec(piece);
    if (no) { read(piece.slice(0, no.index)); unmatched.push(piece.slice(no.index).trim().toLowerCase()); return; }
    const reg = splitRegimen(piece);
    if (reg) { regimen = reg.regimen.name; reg.regimen.drugs.forEach((d) => drugs.add(d)); read(reg.before); read(reg.after); return; }
    const parts = piece.split(JOINERS).filter((p) => p.trim());
    if (parts.length > 1) { parts.forEach(read); return; }
    const words = realWords(parts[0] ?? "");
    if (!words.length || known(words.join(" "))) return;
    // "cisplatin pemetrexed": take the names we know. "oxali platin": none is known, so it stays one unknown phrase.
    const unknown = words.filter((w) => !known(w));
    if (unknown.length) unmatched.push(unknown.join(" ").toLowerCase());
  }

  text.split(/[,;\n]+/).forEach(read);
  const names = [...drugs];
  const drug_names = names.length ? names : unmatched.length ? unmatched : [NOTHING_TYPED];
  return { drug_names, regimen, unmatched, hasOxaliplatin: drugs.has("oxaliplatin") };
}
