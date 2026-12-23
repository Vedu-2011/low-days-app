// The two shapes the reader needs (copied from ct3's rules/ts/lib/rules/types.ts).
export interface Regimen {
  id: string;
  name: string;
  aliases: string[];
  drugs: string[];
  has_oxaliplatin: boolean;
  cycle_days: number | null;
  [k: string]: unknown;
}

export interface DrugEntry {
  generic: string;
  rxcui: string;
  rxnorm_name: string;
  brands: string[];
  brands_retired_in_rxnorm: string[];
  spelling_variants_verified: string[];
  spelling_guesses_not_matched: string[];
  source: string;
  date_checked: string;
}
