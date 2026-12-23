import { addDays, daysInRange, diffDays, weekStartSunday } from "./dates";
import { getRule, RULE_IDS, window } from "./rules";
import type { CareTeamWindow, Cycle } from "./schema";
import type { Freshness, LevelReading, OxaliplatinAnswer, VirusLevel } from "./types";

/** The 8 day states of BUILD-SPEC section 3. Never colour alone: the UI adds an icon and a word. */
export type DayState =
  | "chemo" | "extra_care" | "low_care_team" | "low" | "later_possible" | "cold" | "virus_only" | "cant_tell" | "none";

export type Immune = "usual_low" | "later_possible" | "other" | "cant_tell";

export type DayFlag =
  | "cold" | "later_possible_cisplatin" | "later_possible_carboplatin"
  | "growth_shot" | "unknown_drug" | "weekly_dosing" | "oxaliplatin_unsure" | "virus_cant_tell"
  /** No CDC reading exists for this day's week yet. Shown as "no reading yet", never filled in from another week. */
  | "virus_no_reading";

export interface WhyLine { rule_id: string; text: string; source_url: string | null }

export interface DayRisk {
  date: string;
  /** Days since the most recent infusion on or before this date; null before the first one. Day 0 = infusion day. */
  dayIndex: number | null;
  immune: Immune;
  cold: boolean;
  /** Virus readings for this day's WEEK (never daily). */
  virus: Partial<Record<LevelReading["pathogen"], LevelReading>>;
  state: DayState;
  /**
   * True on a low-count day with a High virus this week and fresh data. A chemo day keeps the "Chemo day" state
   * (planner Dec 18) and carries this marking next to it.
   */
  extraCare: boolean;
  flags: DayFlag[];
  why: WhyLine[];
  windowSource: "usual" | "care_team";
  isChemoDay: boolean;
  /**
   * On a low-count day: the infusion date whose low-count window covers this day (the latest such). With one cycle it is
   * the same as the last infusion; with overlapping cycles it can be an earlier one, and the "Day N" label counts from it.
   */
  lowSince?: string | null;
}

export interface BuildDaysOptions {
  today: string;
  horizonDays?: number;
  /** Explicit range (tests, print sheet). Default: today .. today + horizonDays - 1. */
  from?: string;
  to?: string;
  careTeamWindow?: CareTeamWindow | null;
  oxaliplatin: OxaliplatinAnswer;
}

export const DEFAULT_HORIZON_DAYS = 21;
const PLATINUM_CIS = "cisplatin";
const PLATINUM_CARBO = "carboplatin";
const GROWTH_SHOTS = new Set(["filgrastim", "pegfilgrastim"]);
const WEEKLY_GAP_DAYS = 7;
const LEVEL_RANK: Record<VirusLevel, number> = { "Very Low": 0, Low: 1, Moderate: 2, High: 3, "Very High": 4 };

export function isHighLevel(level: VirusLevel): boolean {
  return LEVEL_RANK[level] >= LEVEL_RANK.High;
}

/** CDC data age in days -> freshness word (fixtures: 7 fresh, 8 and 14 a little old, 15 can't tell). */
export function freshnessFromAge(ageDays: number): Freshness {
  if (ageDays <= 7) return "fresh";
  if (ageDays <= 14) return "a_little_old";
  return "cant_tell";
}

/**
 * Extra care only if low-count day AND a virus is High/Very High that week AND the data is not too old.
 * Virus High alone never tints (quiet-virus rule). Fixture: spec/fixtures/extra-care.json.
 */
export function isExtraCare(
  immune: "usual_low" | "care_team_low" | "later_possible" | "other" | "cant_tell",
  worst: VirusLevel | null,
  freshness: Freshness,
): boolean {
  if (immune !== "usual_low" && immune !== "care_team_low") return false;
  if (!worst || freshness === "cant_tell") return false;
  return isHighLevel(worst);
}

function whyOf(id: string): WhyLine {
  const r = getRule(id);
  return { rule_id: id, text: r.text, source_url: r.source_url };
}

interface Marks {
  usual: Set<string>;
  careTeam: Set<string>;
  later: Map<string, "cisplatin" | "carboplatin">;
  cold: Set<string>;
  chemo: Set<string>;
  growthShot: Set<string>;
  unknownDrug: Set<string>;
  weekly: Set<string>;
}

/** The latest infusion on or before `date` whose low-count window (care team's, else the usual one) covers `date`. */
function lowWindowStart(infusions: readonly string[], date: string, w: CareTeamWindow | null): string | null {
  const nadir = window(RULE_IDS.nadir);
  const [from, to] = w ? [w.from_day, w.to_day] : [nadir.start, nadir.end];
  const hit = [...infusions].reverse().find((d) => d <= date && diffDays(d, date) >= from && diffDays(d, date) <= to);
  return hit ?? null;
}

export interface DrugDoubt {
  /** At least one word the person typed is not a drug the app knows. */
  unknown: boolean;
  /** A growth shot (Neulasta and others) can move the low days. */
  growth: boolean;
}

/**
 * Why the usual 7 to 12 days may not fit this person's drugs. The usual days stay marked either way (planner, Dec 23): taking
 * them off read as "no low days". `known` null = the person typed no drugs. Not used when the care team gave the days.
 */
export function drugDoubt(cycle: Pick<Cycle, "drug_names" | "unmatched">, known: ReadonlySet<string> | null): DrugDoubt {
  const names = cycle.drug_names.map((n) => n.toLowerCase());
  return {
    unknown: known !== null && ((cycle.unmatched?.length ?? 0) > 0 || names.some((n) => !known.has(n))),
    growth: names.some((n) => GROWTH_SHOTS.has(n)),
  };
}

function collectMarks(cycles: readonly Cycle[], opts: BuildDaysOptions, known: ReadonlySet<string> | null): Marks {
  const nadir = window(RULE_IDS.nadir);
  const cis = window(RULE_IDS.cisplatinLater);
  const carbo = window(RULE_IDS.carboplatinLater);
  const cold = window(RULE_IDS.cold);
  const m: Marks = {
    usual: new Set(), careTeam: new Set(), later: new Map(), cold: new Set(),
    chemo: new Set(), growthShot: new Set(), unknownDrug: new Set(), weekly: new Set(),
  };
  const sorted = [...cycles].sort((a, b) => (a.infusion_date < b.infusion_date ? -1 : 1));
  const span = (d0: string, s: number, e: number) => daysInRange(addDays(d0, s), addDays(d0, e));

  sorted.forEach((c, i) => {
    const d0 = c.infusion_date;
    m.chemo.add(d0);
    const names = new Set(c.drug_names.map((n) => n.toLowerCase()));
    const w = opts.careTeamWindow ?? null;
    const lowDays = w ? span(d0, w.from_day, w.to_day) : span(d0, nadir.start, nadir.end);

    lowDays.forEach((d) => (w ? m.careTeam : m.usual).add(d));
    const doubt = drugDoubt(c, known);
    if (doubt.unknown && !w) lowDays.forEach((d) => m.unknownDrug.add(d));
    if (doubt.growth && !w) lowDays.forEach((d) => m.growthShot.add(d));

    if (names.has(PLATINUM_CIS)) span(d0, cis.start, cis.end).forEach((d) => m.later.set(d, "cisplatin"));
    if (names.has(PLATINUM_CARBO)) span(d0, carbo.start, carbo.end).forEach((d) => m.later.set(d, "carboplatin"));
    if (opts.oxaliplatin !== "no") span(d0, cold.start, cold.end).forEach((d) => m.cold.add(d));

    const next = sorted[i + 1];
    if (next && diffDays(d0, next.infusion_date) <= WEEKLY_GAP_DAYS) {
      lowDays.forEach((d) => m.weekly.add(d));
      span(next.infusion_date, nadir.start, nadir.end).forEach((d) => m.weekly.add(d));
    }
  });
  return m;
}

/**
 * The reading for the day's own CDC week, and nothing else. A week with no row yet (any week after the newest CDC week)
 * returns [] so the app says "no reading yet". The newest level is never carried forward (planner Dec 18, decision 1).
 */
function virusForDay(date: string, readings: readonly LevelReading[]): LevelReading[] {
  const week = weekStartSunday(date);
  const out: LevelReading[] = [];
  for (const pathogen of ["COVID", "FluA", "RSV"] as const) {
    const exact = readings.find((r) => r.pathogen === pathogen && r.week_start === week);
    if (exact) out.push(exact);
  }
  return out;
}

/**
 * Pure. BUILD-SPEC 4.5. Day 0 = infusion day. Never returns a forecast field.
 * `knownDrugs` (generic names) lets the caller flag cycles whose drugs the app does not know. Their usual days stay marked.
 */
export function buildDays(
  cycles: readonly Cycle[],
  readings: readonly LevelReading[],
  opts: BuildDaysOptions,
  knownDrugs: ReadonlySet<string> | null = null,
): DayRisk[] {
  const horizon = opts.horizonDays ?? DEFAULT_HORIZON_DAYS;
  const from = opts.from ?? opts.today;
  const to = opts.to ?? addDays(opts.today, horizon - 1);
  const marks = collectMarks(cycles, opts, knownDrugs);
  const infusions = [...new Set(cycles.map((c) => c.infusion_date))].sort();

  return daysInRange(from, to).map((date): DayRisk => {
    const flags: DayFlag[] = [];
    const why: WhyLine[] = [];
    const lastInfusion = [...infusions].reverse().find((d) => d <= date);
    const dayIndex = lastInfusion ? diffDays(lastInfusion, date) : null;
    const isChemoDay = marks.chemo.has(date);
    const lowSince = lowWindowStart(infusions, date, opts.careTeamWindow ?? null);

    const viaCareTeam = marks.careTeam.has(date);
    const viaUsual = marks.usual.has(date);
    const isLow = viaCareTeam || viaUsual;
    const later = marks.later.get(date);
    const isCold = marks.cold.has(date);

    let immune: Immune = "other";
    if (isLow) immune = "usual_low";
    else if (later) immune = "later_possible";

    if (marks.unknownDrug.has(date)) flags.push("unknown_drug");
    if (marks.growthShot.has(date)) flags.push("growth_shot");
    if (marks.weekly.has(date)) flags.push("weekly_dosing");
    if (isCold) {
      flags.push("cold");
      if (opts.oxaliplatin === "unsure") flags.push("oxaliplatin_unsure");
      why.push(whyOf(RULE_IDS.cold));
    }
    if (viaCareTeam) why.push(whyOf(RULE_IDS.careTeam));
    else if (viaUsual) why.push(whyOf(RULE_IDS.nadir));
    if (marks.unknownDrug.has(date) || marks.growthShot.has(date)) why.push(whyOf(RULE_IDS.nadirVaries));
    if (later === "cisplatin") { flags.push("later_possible_cisplatin"); why.push(whyOf(RULE_IDS.cisplatinLater)); }
    if (later === "carboplatin") { flags.push("later_possible_carboplatin"); why.push(whyOf(RULE_IDS.carboplatinLater)); }

    const virusRows = virusForDay(date, readings);
    const virus: DayRisk["virus"] = {};
    for (const r of virusRows) virus[r.pathogen] = r;
    const usable = virusRows.filter((r) => r.freshness !== "cant_tell");
    const worst = usable.reduce<VirusLevel | null>(
      (acc, r) => (acc === null || LEVEL_RANK[r.level] > LEVEL_RANK[acc] ? r.level : acc), null);
    const freshness: Freshness = virusRows.length && !usable.length ? "cant_tell" : "fresh";
    if (virusRows.length && !usable.length) flags.push("virus_cant_tell");
    if (!virusRows.length) flags.push("virus_no_reading");
    if (virusRows.length) why.push(whyOf(RULE_IDS.virusWeekly));

    const extra = isExtraCare(viaCareTeam ? "care_team_low" : immune, worst, freshness);
    const virusOnly = !extra && worst !== null && isHighLevel(worst);

    let state: DayState = "none";
    if (isChemoDay) state = "chemo";
    else if (extra) state = "extra_care";
    else if (viaCareTeam) state = "low_care_team";
    else if (viaUsual) state = "low";
    else if (immune === "later_possible") state = "later_possible";
    else if (isCold) state = "cold";
    else if (virusOnly) state = "virus_only";

    return {
      date, dayIndex, immune, cold: isCold, virus, state, extraCare: extra, flags, why,
      windowSource: viaCareTeam ? "care_team" : "usual", isChemoDay,
      lowSince: isLow ? lowSince : null,
    };
  });
}

/** Default answer for the oxaliplatin question, from the drug names (the person can still change it). */
export function oxaliplatinFromCycles(cycles: readonly Cycle[]): OxaliplatinAnswer {
  if (cycles.some((c) => c.drug_names.includes("oxaliplatin"))) return "yes";
  if (cycles.some((c) => (c.unmatched?.length ?? 0) > 0)) return "unsure";
  return "no";
}
