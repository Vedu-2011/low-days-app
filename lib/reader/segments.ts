/** Split text into the small pieces we read one at a time (a line, or a cell of "a | b" / "a; b" written on one line). */
export interface Segment { text: string; line: number }

import { findDates } from "./dateFinder";

const hasDate = (s: string): boolean => findDates(s).length > 0;

export function splitSegments(text: string): Segment[] {
  const out: Segment[] = [];
  text.split(/\r?\n/).forEach((rawLine, line) => {
    const trimmed = rawLine.trim();
    if (!trimmed) return;
    if (/^\|?\s*:?-{2,}/.test(trimmed)) return; // markdown table separator
    if (trimmed.startsWith("|")) { out.push({ text: trimmed, line }); return; } // a table row stays whole
    const pipes = trimmed.split("|").map((s) => s.trim()).filter(Boolean);
    for (const piece of pipes) {
      // "Nov 12; Nov 26; Dec 10": split on ";" only when both sides still hold digits, so "cisplatin; pemetrexed" stays whole.
      const parts = piece.split(";").map((s) => s.trim()).filter(Boolean);
      const merged: string[] = [];
      for (const p of parts) {
        const prev = merged[merged.length - 1];
        if (prev !== undefined && !(hasDate(p) && hasDate(prev))) merged[merged.length - 1] = `${prev}; ${p}`;
        else merged.push(p);
      }
      merged.forEach((m) => out.push({ text: m, line }));
    }
  });
  return out;
}
