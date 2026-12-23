// Spanish review notes for the photo/text reader. The reader's server code writes its notes in English;
// the Spanish page shows these instead, picked by the note's kind. MACHINE-WRITTEN, not read by a native speaker or a nurse.
import { readerEn, readerEs, type ReaderKey } from "./strings";

interface FlagLike { kind: string; detail: string; dates?: string[] }

const BY_KIND: Readonly<Record<string, string>> = {
  year_missing: "Algunas fechas no tenían año. Usé el año de las fechas de al lado. Por favor, revíselas.",
  unreadable_drug: "No pude identificar el nombre de un medicamento. Por favor, revíselo.",
  not_a_calendar: "Eso no parece un calendario de quimioterapia, o es demasiado texto. Pegue solo sus fechas de quimio.",
  date_unsure: "Dejé fuera algunas fechas o no pude confirmarlas. Por favor, revíselas y agregue la fecha correcta.",
  ambiguous_format: "Algunas fechas se pueden leer de dos maneras (primero el mes o primero el día). Por favor, revíselas.",
  override_invalid: "Los días que escribió su equipo de atención no parecen correctos. Por favor, revíselos.",
  ai_disagrees: "Dos maneras de leer sus fechas no coincidieron. Por favor, revise cada fecha.",
};
const GENERIC = "Por favor, revise esta parte.";

/** One Spanish line for a review note. Never returns the English text. */
export function flagLineEs(f: FlagLike): string {
  if (f.kind === "unsupported") return readerEs["rd-err-size"];
  if (f.kind === "ai_unavailable") return readerEs["rd-err-down"];
  const base = BY_KIND[f.kind] ?? GENERIC;
  return f.dates?.length ? `${base} (${f.dates.join(", ")})` : base;
}

/** The reader's reject message, in Spanish. A message that is one of the reader's own lines maps to its Spanish twin. */
export function rejectMessageEs(message: string | undefined, flags: readonly FlagLike[]): string {
  const key = (Object.keys(readerEn) as ReaderKey[]).find((k) => readerEn[k] === message);
  if (key) return readerEs[key];
  const first = flags[0];
  return first ? flagLineEs(first) : readerEs["rd-err-notcal"];
}
