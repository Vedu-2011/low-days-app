export type RuleKind =
  | "action" | "cold" | "display" | "fever" | "limit" | "nadir" | "nadir-later"
  | "nadir-note" | "override" | "precaution" | "privacy";

/** One row of rules.json (BUILD-SPEC 4.2). Day 0 = infusion day. */
export interface RiskRule {
  id: string;
  kind: RuleKind;
  start_day: number | null;
  end_day: number | null;
  text: string;
  /** null only for product policies (override, privacy, display, limit): those carry a `decision` instead. */
  source_url: string | null;
  quote: string | null;
  date_checked: string;
  decision?: string;
}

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

export type VirusLevel = "Very Low" | "Low" | "Moderate" | "High" | "Very High";
export type Freshness = "fresh" | "a_little_old" | "cant_tell";
export type Pathogen = "COVID" | "FluA" | "RSV";

/** What the app loads from ct2's data, already resolved to the person's place. */
export interface LevelReading {
  scope: "county" | "state";
  fips_or_state: string;
  pathogen: Pathogen;
  /** Sunday that starts the CDC week. */
  week_start: string;
  level: VirusLevel;
  n_sites: number;
  asOf: string;
  freshness: Freshness;
  fallbackFrom?: "county";
}

export type OxaliplatinAnswer = "yes" | "no" | "unsure";
