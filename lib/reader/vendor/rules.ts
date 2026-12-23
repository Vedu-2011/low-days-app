import regimensJson from "./data/regimens.json";
import drugsJson from "./data/drugs.json";
import type { DrugEntry, Regimen } from "./types";

export const REGIMENS = regimensJson as unknown as Regimen[];
export const DRUGS = drugsJson as unknown as DrugEntry[];
