export const FORM_DATE_SLOTS = 3;

/**
 * The start form holds 3 chemo dates. When a calendar has more, show the ones that matter for the plan:
 * start at the most recent visit that is today or earlier (its low days may still be going), then go forward.
 * `dropped` is how many were left out, so the page can say so.
 */
export function pickFormDates(isoDates: string[], today: string, slots = FORM_DATE_SLOTS): { picked: string[]; dropped: number } {
  const sorted = [...new Set(isoDates)].sort();
  if (sorted.length <= slots) return { picked: sorted, dropped: 0 };
  let start = 0;
  sorted.forEach((d, i) => { if (today && d <= today) start = i; });
  const from = Math.min(start, sorted.length - slots);
  const picked = sorted.slice(from, from + slots);
  return { picked, dropped: sorted.length - picked.length };
}
