import { DRUGS, REGIMENS } from "./rules";

export type MatchStatus =
  | "exact" // generic name, or a brand name listed in RxNorm
  | "spelling" // a typo that RxNorm's own search resolved to this drug (drugs.json)
  | "nickname" // everyday name (hand-added, see NICKNAMES)
  | "fuzzy" // our own close-spelling guess: ALWAYS ask the person to confirm
  | "none";

export interface DrugMatch {
  input: string;
  status: MatchStatus;
  generic?: string;
  /** True for fuzzy guesses: the app shows "Did you mean <generic>?". Never accept silently. */
  needsConfirm: boolean;
}

export interface RegimenMatch {
  regimenId: string;
  name: string;
  drugs: string[];
  has_oxaliplatin: boolean;
}

/**
 * Everyday names people write on calendars. Added by hand (not RxNorm, not source-checked);
 * kept short on purpose. drugs.json holds the RxNorm-checked names.
 */
export const NICKNAMES: Readonly<Record<string, string>> = {
  "red devil": "doxorubicin",
  carbo: "carboplatin",
  cis: "cisplatin",
  pem: "pemetrexed",
  gem: "gemcitabine",
  "folinic acid": "leucovorin",
  cytoxan: "cyclophosphamide",
  taxol: "paclitaxel",
  taxotere: "docetaxel",
};

/** lowercase, accents off, dashes/dots/underscores removed, spaces collapsed. */
export function normalizeName(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[-._']/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

interface Index {
  exact: Map<string, string>;
  spelling: Map<string, string>;
  nickname: Map<string, string>;
  blocked: Set<string>;
  fuzzyKeys: { key: string; generic: string }[];
  generics: Set<string>;
}

function buildIndex(): Index {
  const idx: Index = {
    exact: new Map(), spelling: new Map(), nickname: new Map(), blocked: new Set(),
    fuzzyKeys: [], generics: new Set(),
  };
  const put = (m: Map<string, string>, name: string, generic: string) => {
    const k = normalizeName(name);
    m.set(k, generic);
    if (k.includes(" ")) m.set(k.replace(/ /g, ""), generic); // "5 fu" also matches "5fu"
  };
  for (const d of DRUGS) {
    idx.generics.add(d.generic);
    put(idx.exact, d.generic, d.generic);
    for (const b of [...d.brands, ...d.brands_retired_in_rxnorm]) put(idx.exact, b, d.generic);
    for (const v of d.spelling_variants_verified) put(idx.spelling, v, d.generic);
    for (const g of d.spelling_guesses_not_matched) idx.blocked.add(normalizeName(g));
  }
  for (const [n, g] of Object.entries(NICKNAMES)) put(idx.nickname, n, g);
  // Fuzzy only against real names (>= 6 letters), never against short nicknames.
  const names = [...idx.exact.entries(), ...idx.spelling.entries()];
  for (const [key, generic] of names) if (key.length >= 6 && !key.includes(" ")) idx.fuzzyKeys.push({ key, generic });
  return idx;
}

const INDEX = buildIndex();

/** Optimal string alignment distance (insert, delete, replace, swap neighbours). */
export function editDistance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, d[i - 2]![j - 2]! + 1);
      d[i]![j] = v;
    }
  }
  return d[a.length]![b.length]!;
}

const none = (input: string): DrugMatch => ({ input, status: "none", needsConfirm: false });

/** How many edits we allow: 1 for names up to 9 letters, 2 for longer ones. */
function allowedEdits(len: number): number {
  return len >= 10 ? 2 : 1;
}

export function matchDrug(input: string): DrugMatch {
  const k = normalizeName(input);
  if (!k) return none(input);
  const hit = (status: MatchStatus, generic: string): DrugMatch => ({ input, status, generic, needsConfirm: false });

  const exact = INDEX.exact.get(k);
  if (exact) return hit("exact", exact);
  const spelling = INDEX.spelling.get(k);
  if (spelling) return hit("spelling", spelling);
  const nick = INDEX.nickname.get(k);
  if (nick) return hit("nickname", nick);
  if (INDEX.blocked.has(k)) return none(input); // "oxali platin": RxNorm did not resolve it, so neither do we
  if (k.includes(" ") || k.length < 6) return none(input);

  // Close spelling: one clear winner only. Ties between two different drugs mean "can't tell".
  const best = new Map<string, number>();
  for (const { key, generic } of INDEX.fuzzyKeys) {
    const dist = editDistance(k, key);
    if (dist <= allowedEdits(Math.min(k.length, key.length)) && dist < (best.get(generic) ?? Infinity)) best.set(generic, dist);
  }
  const ranked = [...best.entries()].sort((a, b) => a[1] - b[1]);
  const [first, second] = ranked;
  if (!first || (second && second[1] === first[1])) return none(input);
  return { input, status: "fuzzy", generic: first[0], needsConfirm: true };
}

export function isKnownGeneric(name: string): boolean {
  return INDEX.generics.has(name.toLowerCase());
}

export const KNOWN_GENERICS: ReadonlySet<string> = INDEX.generics;

interface RegimenName { key: string; regimen: (typeof REGIMENS)[number]; caseSensitive: boolean }

/** Regimen shorthand -> drugs. Names of 3 letters or fewer (AC, TC) only count in capitals. */
const REGIMEN_NAMES: RegimenName[] = REGIMENS.flatMap((r) =>
  [r.name, ...r.aliases]
    .flatMap((n) => n.split(" / "))
    .filter((n) => !/[+()]/.test(n) && n.split(/\s+/).length <= 2)
    .map((n) => ({ key: n, regimen: r, caseSensitive: n.replace(/[^A-Za-z]/g, "").length <= 3 })),
);

function regimenRegex(n: RegimenName): RegExp {
  const esc = n.key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "[\\s-]*");
  return new RegExp(`(?<![A-Za-z0-9])${esc}(?![A-Za-z0-9])`, n.caseSensitive ? "" : "i");
}

const REGIMEN_RES = REGIMEN_NAMES.map((n) => ({ n, re: regimenRegex(n) }));

const topRegimen = (text: string) => REGIMEN_RES.filter(({ re }) => re.test(text)).sort((a, b) => b.n.key.length - a.n.key.length)[0];

const asMatch = (r: RegimenName["regimen"]): RegimenMatch =>
  ({ regimenId: r.id, name: r.name, drugs: [...r.drugs], has_oxaliplatin: r.has_oxaliplatin });

/** Find regimen shorthand written anywhere in a line of text. Longest name wins. */
export function findRegimen(text: string): RegimenMatch | null {
  const top = topRegimen(text);
  return top ? asMatch(top.n.regimen) : null;
}

/** The same match, plus the words around it ("TC + Neulasta" → TC and "+ Neulasta"), so nothing the person typed is lost. */
export function splitRegimen(text: string): { regimen: RegimenMatch; before: string; after: string } | null {
  const top = topRegimen(text);
  const hit = top?.re.exec(text);
  if (!top || !hit) return null;
  return { regimen: asMatch(top.n.regimen), before: text.slice(0, hit.index), after: text.slice(hit.index + hit[0].length) };
}
