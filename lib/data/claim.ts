/** "About 6 in 10" from a share between 0 and 1. The number comes from overlap.csv, never typed by hand. */
export function inTen(share: number): { whole: number; words: string } {
  const whole = Math.min(10, Math.max(0, Math.round(share * 10)));
  return { whole, words: `${whole} in 10` };
}
