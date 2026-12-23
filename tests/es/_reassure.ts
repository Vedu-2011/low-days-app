// Shared by the unit test and the browser test: words that would tell a patient a day is safe (expert feedback, Dec 22).
// Serious infections happen OUTSIDE the usual low-count days, so no line may give false reassurance.

/** Reassuring even when the line also says "no": the "no" is part of the phrase. */
export const ALWAYS_BANNED_ES: readonly RegExp[] = [
  /no se preocupe/i, /no te preocupes/i, /no hay (de )?qu[eé] preocuparse/i, /sin preocupaci/i, /despreocup/i,
  /no se alarme/i, /no hay motivo de alarma/i, /no pasa nada/i, /no hay problema/i, /sin problema/i,
  /sin riesgo/i, /(bajo|poco|menos|m[ií]nimo) riesgo/i, /riesgo (bajo|m[ií]nimo|reducido)/i,
  /tranquil/i, /todo (est[aá] |va )?bien/i, /todo despejado/i, /despejad[oa]/i, /d[ií]a normal/i, /d[ií]a libre/i,
  /libre de (riesgo|infecc)/i, /puede relajarse/i, /rel[aá]jese/i, /est[aá]s? bien\b/i, /est[aá] a salvo/i,
  /nada de qu[eé] preocuparse/i, /improbable/i, /poco probable/i, /no es (grave|urgente)/i, /desc[aá]nse/i,
];
/** Fine only in a sentence that says no / nunca / ni ("Esto no quiere decir que esté a salvo"). */
export const NEGATABLE_ES: readonly RegExp[] = [/\bsegur[oa]s?\b/i, /a salvo/i, /sin peligro/i, /protegid[oa]/i];

/** Real, harmless uses that would trip the list: "No estoy seguro(a)" means "I am not sure" (the oxaliplatin answer). */
const ALLOWED_ES = [/no estoy seguro\(a\)/gi];

export function sentences(text: string): string[] {
  return text.split(/(?<=[.!?¿?])\s+|\n/).map((s) => s.trim()).filter(Boolean);
}

/** A "safe"-type word counts as reassurance unless a negation sits right before it (within 40 characters). */
function negatableHit(word: RegExp, sentence: string): boolean {
  const m = word.exec(sentence);
  if (!m) return false;
  const before = sentence.slice(Math.max(0, m.index - 40), m.index).split(/[;:,]/).pop() ?? "";
  return !/\b(no|nunca|ni)\b/i.test(before);
}

/** The offending sentences in a Spanish text (empty = clean). */
export function reassuringEs(text: string): string[] {
  const hits: string[] = [];
  for (const raw of sentences(text)) {
    let s = raw;
    for (const a of ALLOWED_ES) s = s.replace(a, "");
    if (ALWAYS_BANNED_ES.some((r) => r.test(s))) { hits.push(raw); continue; }
    if (NEGATABLE_ES.some((r) => negatableHit(r, s))) hits.push(raw);
  }
  return hits;
}

/** English reader / app strings. "okay day" and friends. */
export const BANNED_EN: readonly RegExp[] = [
  /\bsafe(r|st)?\b/i, /all clear/i, /low[- ]risk/i, /nothing to worry/i, /you(’|')?re fine/i, /you are fine/i,
  /no worries/i, /okay day/i, /don(’|')?t worry/i, /do not worry/i, /nothing to be afraid/i, /no risk/i,
];
export function reassuringEn(text: string): string[] {
  return sentences(text).filter((s) => BANNED_EN.some((r) => r.test(s)) && !/\b(not|never|n(’|')t)\b/i.test(s));
}
