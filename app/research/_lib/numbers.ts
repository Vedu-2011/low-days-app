import raw from "@/public-data/research/numbers.json";

export interface NumberEntry { value: number; display: string; source: string; where: string }
export interface FileEntry { name: string; bytes: number | null; rows: number | null; dictionaryRows: number | null; sha256: string | null; description: string }
export interface RegimenEntry { id: string; label: string; window: string; source: string }

const data = raw as unknown as {
  numbers: Record<string, NumberEntry>;
  files: FileEntry[];
  regimens: RegimenEntry[];
  stateOrder: string[];
  gapOrder: string[];
  gapPeopleOrder: string[];
};

/** One number by id. A wrong id stops the build: no page can print a number that is not in numbers.json. */
export function num(id: string): NumberEntry {
  const e = data.numbers[id];
  if (!e) throw new Error(`numbers.json has no number "${id}"`);
  return e;
}
export const allNumbers = data.numbers;
export const publishedFiles = data.files;
export const regimens = data.regimens;
export const stateOrder = data.stateOrder;
export const gapOrder = data.gapOrder;
export const gapPeopleOrder = data.gapPeopleOrder;
