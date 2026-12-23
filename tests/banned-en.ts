// Words and phrases that would tell a patient a day is safe (expert feedback, Dec 22 2026: an oncology nurse).
// Serious infections happen OUTSIDE the usual low-count days, so no English line may reassure.
// These are banned EVEN INSIDE a sentence that says "not": the word itself must never appear.
export const BANNED_EN: readonly { name: string; re: RegExp }[] = [
  { name: "safe / safer / safest / safely", re: /\bsafe(r|st|ly)?\b/i },
  { name: "all clear", re: /\ball[- ]clear\b/i },
  { name: "low risk", re: /\blow(er)?[- ]risk\b|\brisk is low\b|\bless risk\b|\bno risk\b|\brisk[- ]free\b/i },
  { name: "nothing to worry", re: /\bnothing to (worry|be (afraid|worried))\b/i },
  { name: "you're fine", re: /\byou(’|')?re fine\b|\byou are fine\b|\byou(’|')?re okay\b|\byou are okay\b|\byou(’|')?re good\b/i },
  { name: "no worries / don't worry", re: /\bno worr(y|ies)\b|\bdon(’|')?t worry\b|\bdo not worry\b|\bno need to worry\b/i },
  { name: "okay day", re: /\bok(ay)? day\b|\bgood day\b|\bclear day\b|\bnormal day\b|\bthat is okay\b|\bthat(’|')?s okay\b/i },
  { name: "is fine / just normal", re: /\b(is|that(’|')?s|it(’|')?s) (just )?fine\b|\b(just|only) a (normal|regular|quiet|usual) day\b|\bquiet day\b|\bnothing to do\b|\bno need to\b|\bnot at risk\b|\bno danger\b|\bminimal risk\b|\breduced risk\b|\bhealthy day\b/i },
  { name: "all good / relax", re: /\ball good\b|\brelax\b|\bnothing to see\b|\bno problem\b/i },
];

/** The banned phrases found in a text (empty = clean). */
export function bannedHits(text: string): string[] {
  return BANNED_EN.filter((b) => b.re.test(text)).map((b) => `${b.name}: …${(text.match(b.re)?.[0] ?? "")}…`);
}
