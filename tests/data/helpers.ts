/** Words that would sound like a forecast. They may appear only in a sentence that says we did NOT do that. */
const FORECAST = /\b(forecast\w*|predict\w*|projection\w*|will rise|will fall|will be high|expect\w*)\b/i;
const NEGATION = /\b(not|no|never|nothing|without|cannot|can[’']t|didn[’']t|doesn[’']t|isn[’']t|neither|nor)\b|n[’']t\b/i;

const NEGATION_WINDOW = 60;

/** A forecast word is fine only when a negation sits within 60 characters before it, in the same sentence. */
/** Data-dictionary wording about the leave-one-county-out test: "predicted" there means a stand-in value, not the future. */
const STAND_IN_WORDING = /hidden and predicted from other counties/g;

export function isForecastFree(text: string): string[] {
  const sentences = text.replace(STAND_IN_WORDING, "hidden and filled from other counties").replace(/\s+/g, " ").split(/(?<=[.!?])\s+/);
  return sentences.filter((s) => {
    const g = new RegExp(FORECAST.source, "gi");
    for (const m of s.matchAll(g)) {
      const before = s.slice(Math.max(0, m.index - NEGATION_WINDOW), m.index);
      if (!NEGATION.test(before)) return true;
    }
    return false;
  });
}

/** Numbers that are fine to type by hand: dates, years, ids, labels, and the fixed "95%" interval name. */
const ALLOWED: RegExp[] = [
  /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{1,2}(?: \d{4})?\b/g,
  /\b\d{4}[–-]\d{2}\b/g, // 2025–26
  /\b(?:19|20)\d{2}\b/g, // years
  /\bPMID \d+\b/g,
  /\b[a-z]{4}-[a-z0-9]{3,4}\b|\batcp-73re\b|\bmpgq-jmmr\b|\bymmh-divb\b|\b45cq-cw4i\b|\bj9g8-acpt\b/g,
  /\bCC BY-NC 4\.0\b/g,
  /\b95%/g,
  /\b38°C/g,
  /\bSHA-256\b/g,
  /\bLag \d\b/g,
  /\bFigure \d\b/g,
  /\bVintage 2024\b/g,
  /\b2-week\b/g,
  /\b\d+ to \d+ weeks?\b|\b1 to 2\b/g, // plain-words ranges in method intro are checked by eye
  /\b\d+(?:st|nd|rd|th)\b/g,
];

/** Digit tokens left after removing the allowed ones. Empty list = nothing slipped in. */
export function strayNumbers(text: string): string[] {
  let t = text.replace(/\s+/g, " ");
  for (const re of ALLOWED) t = t.replace(re, " ");
  return [...t.matchAll(/[^\s]*\d[^\s]*/g)].map((m) => m[0]);
}
