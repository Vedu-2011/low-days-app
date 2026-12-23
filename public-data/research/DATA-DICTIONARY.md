# Data dictionary (all dates are ISO yyyy-mm-dd; weeks run Sunday → Saturday)
Source rows: CDC dataset atcp-73re (WVAL by site and week, 188,734 site-weeks Oct 2025 – Dec 12 2026). County link: site → county_fips from the three sample-level sets (ymmh-divb, 45cq-cw4i, j9g8-acpt). County names: Census Vintage 2024 (co-est2024-alldata); where Census has no match (old Connecticut counties), the name CDC gives for the site.
10 of 188,734 site-weeks have no county link; they appear in state_week.csv but not county_week.csv. A site that serves several counties is counted in each of them.

## county_week.csv (132,938 rows, 862 counties) and state_week.csv (9,645 rows, 52 jurisdictions)
| Column | Meaning |
|---|---|
| county_fips | 5-digit county code, text (keep leading zeros). County file only |
| county | County name. County file only |
| state | 2-letter code (52 jurisdictions: 49 states + DC + GU + VI; ND has no site) |
| week_start | Sunday that starts the CDC week (CDC's week_end minus 6 days) |
| pathogen | COVID (SARS-CoV-2), FluA (influenza A), RSV. Never compare the raw number across viruses: cutoffs differ |
| level | Very Low / Low / Moderate / High / Very High — category of median_wval using CDC's cutoffs (Flu A 2.4/5.5/10.2/15.6, COVID 2.6/4.9/7.9/11.6, RSV 1.7/3.4/5.4/8.1; checked 0 mismatches against the file's own site categories) |
| median_wval | Median of the site WVAL values in that county (or state) that week. WVAL = how far today is above the site's own usual low level, in standard deviations. 1.0 is common ("at or below usual low") |
| n_sites | Sites that reported that week. 1 site = a noisy county number; show it |
| pop_served | SUM of population_served of those sites. Sites can overlap, so it is not unique people |
| stale_flag | Only on the LATEST row of each county (or state) × virus, else empty. Age = newest week CDC published (week ending Dec 12 2026) minus this row's week. fresh (≤7 days) · a_little_old (8–14) · cant_tell (>14: show "can't tell"). This is my own rule, explained on the method page |
| source_mix | Count of sites by lab source that week, e.g. `State_Territory:3;WastewaterSCAN:1`. `+` joins two sources on one site |
| wastewaterscan_share | Share of that week's sites whose source includes WastewaterSCAN (0–1) |

## overlap.csv (28,368 rows = 788 counties × 2 schedules × 18 start weeks)
| Column | Meaning |
|---|---|
| schedule | q14 = infusion every 14 days, q21 = every 21 days (illustration only) |
| start_week | Saturday of the first infusion; the 18 Saturdays Nov 1 2025 – Feb 28 2026 |
| county_fips, county, state | as above |
| overlap_1_cycle | 1 if the day 7–12 window after the first infusion touches a week where the county's level is High or Very High for ANY of the 3 viruses; else 0 |
| overlap_4_cycles / overlap_6_cycles | 1 if any of the first 4 / 6 windows does. The 4 and 6 are an assumed course length, not from a source |
Rules: a window touches a week if any of its days falls in that week. A week with no data counts as NOT High (lower bound). Only counties with data in ≥12 of the 18 winter weeks for some virus are included. The 7–12 day window is a "usual range" default used to define a time window, not a medical claim.
Check: mean of overlap_1_cycle over all rows = 60% (counties); mean of overlap_4_cycles for q14 = 91%.

## replication.csv (added Dec 18 2026)
The old CDC weeks behind this file are public (dataset atcp-73re, weeks ending 2023-10-01 to 2025-09-30). The script that made the file is not in this download, so this file is a result to read and check, not one you can rebuild from the pack alone.
| Column | Meaning |
|---|---|
| season | 2023-24, 2024-25, 2025-26 (infusion start Saturdays Nov 1 – Feb 28 of that winter) |
| level | state (all with data), state12 (≥12 winter weeks of data), county (≥12 winter weeks) |
| schedule_cycles | q14x1 = one infusion; q14x4 = any of first 4 windows (14-day cycle); q21x4 etc. Window = day 7–12 after infusion |
| n_start_saturdays | 18 (2025-26) or 17 (older winters) |
| n_units | states or counties counted |
| mean_share | mean over units of the share of start weeks whose window touched a High/Very High week (any of 3 viruses) |
| ci95_low / ci95_high | percentile bootstrap, 5,000 resamples of units, seed 20261218 (county CIs ignore clustering by state) |

## by_regimen.csv (added Dec 18 2026)
| Column | Meaning |
|---|---|
| regimen_id, label | id from rules/regimens.json (generic-q14 / generic-q21 = default window on a plain schedule) |
| window_days_after_infusion | e.g. 18-23 (cisplatin label), 9-14 (5-FU label), 7-12 = default (no label days) |
| cycle_days, n_cycles | cycle length (blank = unknown, single infusion); 1, 2, 4 or 6 cycles. 2/4/6 are assumed course lengths |
| season, level, n_units | as replication.csv; level is state or county |
| mean_share, ci95_low, ci95_high | as replication.csv |
| window_source | the label the window comes from, or "default, not a source" |

## coverage_gaps.csv (52 rows: 50 states + DC + US_total) — who the map misses
| Column | Meaning |
|---|---|
| state | 2-letter code, or US_total |
| population_2020, counties | Census 2020 people and counties (50 states + DC only; old Connecticut counties) |
| counties_with_site | Counties with at least one WVAL site-week since Oct 1 2025 |
| share_people_no_site_in_county | 0–1. Share of the state's people living in a county with no site (any time since Oct 2025) |
| share_people_no_site_recent_3wk | Same, but a site must have reported in the last 3 weeks (any of the 3 viruses) |
| urban_people, rural_people | Census 2020 urban-area vs other people (Census "urban"/"rural") |
| share_urban_people_no_site, share_rural_people_no_site | 0–1, as above within each group; blank when the state has none of that group |
Source: Census 2020 urban-rural county file + county_week.csv + CDC site lists. Notes: COVERAGE-GAPS.md.

## coverage_fallback.csv — error of the "no site in your county" fallbacks
Each covered county-week is hidden and predicted from other counties; compared with its real level. Needs at least 2 other covered counties in the state for the state fallback.
| Column | Meaning |
|---|---|
| group | all, mostly_urban or mostly_rural (county ≥50% urban people = mostly_urban) |
| fallback | state_others (median of the other covered counties in the state) or nation_others (median of all counties in other states) |
| pathogen | COVID, FluA, RSV or ALL |
| county_weeks | Number of county-weeks tested |
| same_level_pct, within_one_level_pct | Fallback level equals / is within one step of the true county level |
| avg_levels_off | Mean absolute difference in levels (0–4 scale) |
| high_plus_truth_pct | Share of county-weeks that were High or Very High |
| high_plus_missed_pct_of_truth | Of the true High+ weeks, share where the fallback was below High |
| high_plus_false_alarm_pct | Of the not-High+ weeks, share where the fallback said High+ |
| high_plus_agree_pct | Share where fallback and county agree on High+ vs not |

## three_virus.csv (8 rows) — one virus at a time (added Dec 19 2026)
One infusion, days 7–12 after the dose, on each of the 18 Saturdays Nov 1 2025 – Feb 28 2026. A start "hits" if its window touches a week where the unit's median site level is High or Very High. A week with no data counts as not High. Credit: CDC NWSS. Notes: the .md next to the source file says each unit (a state or a county) counts equally, and the 95% range comes from resampling the units (2,000 draws, seed 7); it covers which places were sampled, not week-to-week noise.
| Column | Meaning |
|---|---|
| level | state or county |
| virus | COVID, RSV, any of COVID+RSV, or any of COVID+FluA+RSV (the main headline) |
| units | States (including DC and territories with data) or counties counted |
| mean_share, median_share | 0–1. Average and middle share of start weeks that hit, across units |
| ci95_low, ci95_high | 95% range of mean_share, resampling units |
| units_with_zero | Units where no start week hit |

## hospital_tie_summary.csv (12 rows) — wastewater against patients in hospital (added Dec 19 2026)
Spearman rank correlation. Lag k sets wastewater in week t against patients in hospital in week t+k. Hospital numbers are patients in a hospital bed that week (CDC NHSN, dataset mpgq-jmmr), not new admissions. States, not people: this says nothing about any one person.
| Column | Meaning |
|---|---|
| virus, lag | COVID, FluA or RSV; lag in weeks (0 to 3) |
| states | States with at least 20 overlapping weeks |
| state_median_rho, state_ci_lo, state_ci_hi | Median correlation across states, with a 95% range resampling states (2,000 draws, seed 7) |
| share_positive | 0–1. Share of states with a correlation above zero |
| nat_n_weeks, nat_rho, nat_ci_lo, nat_ci_hi | Median-of-states wastewater against the file's own US hospital row; 95% range uses blocks of 4 weeks (2,000 draws, seed 7) |

## hospital_tie_by_state.csv (588 rows) — the same correlation for each state (added Dec 19 2026)
| Column | Meaning |
|---|---|
| virus, lag, state | Virus, lag in weeks, 2-letter state code |
| rho | Spearman correlation for that state, virus and lag |

## sensitivity.csv (84 rows) — a different low-count window, start day or winter (added Dec 23 2026)
One infusion on each start date from Nov 1 to Feb 28. 84 rows = 7 windows × 3 winters × 2 levels × 2 kinds of start day. Built by the sensitivity script in the public code (scripts folder) from the same raw CDC files as replication.csv. The script stops if its days 7–12 rows do not match replication.csv, or its treatment rows do not match by_regimen.csv.
| Column | Meaning |
|---|---|
| window_id, window_days | The low-count window tested, as days after the infusion. default = the app's 7–12; wide = 6–14; narrow = 8–12; the rest are treatment windows from drug labels |
| winter, level | 2023-24, 2024-25 or 2025-26; state or county |
| start_days | saturdays (the main method) or mon-fri (every weekday). CDC weeks end on Saturday, so the start day decides which weeks a short window can touch |
| n_start_dates, n_places, n_states | Start dates tested, places averaged, and the states they sit in |
| share_hit | 0–1. Average share of start dates whose window touched a High or Very High week. Missing weeks count as not High, so this is a floor |
| ci95_low, ci95_high | 95% range of share_hit, 50,000 resamples of STATES (seed 20261218), for counties too. It covers which places were sampled. It does not cover the change from winter to winter |
| share_cant_tell | 0–1. Share of start dates with no hit where at least one virus reading was missing in a week the window touched. share_hit + share_cant_tell is the ceiling |
| share_people_in_counted_counties | 0–1. Share of the 2020 US population living in the counties averaged. County rows only |
| window_source | Where the window comes from |
Note: replication.csv resamples counties one by one for its county ranges, so they are narrower. Use the county ranges here. The state ranges can differ by 1 point, because replication.csv used 5,000 resamples.

## cycles.csv (12 rows) — four infusions in a row (added Dec 23 2026)
Days 7–12 after each of four infusions, Saturday start dates. Shares match the q14x4 and q21x4 rows of replication.csv. Built by the sensitivity script in the public code (scripts folder).
| Column | Meaning |
|---|---|
| schedule_cycles | q14x4 = four infusions two weeks apart; q21x4 = three weeks apart |
| winter, level | as in sensitivity.csv |
| n_start_dates, n_places | Start Saturdays, and states or counties counted |
| share_hit, ci95_low, ci95_high | 0–1. Average share of start dates where any of the four windows touched a High or Very High week, with a 95% range resampling states |
| share_cant_tell | 0–1. No hit seen, but a reading was missing in a week one of the windows touched |

## held_out.csv (8 rows) — the two older winters against winter 2025–26 (added Dec 23 2026)
The days 7–12 rule was written before the 2023–24 and 2024–25 data were downloaded (both in one download), and nothing was changed after. They are held out from my choices, not from CDC's: CDC re-set its cutoffs in August 2026 with about the last two years of data, which include winter 2024–25. Every share in a row is for the same places. Built by the sensitivity script in the public code (scripts folder).
| Column | Meaning |
|---|---|
| held_out_winter, compared_with | The older winter, and the winter the rule was written on |
| level, start_days | as in sensitivity.csv |
| n_places_in_both | Places counted in both winters |
| share_people_in_places | 0–1. Share of the 2020 US population living in those counties. County rows only |
| share_held_out, share_compared | 0–1. Average share of start dates that hit, in those places, in each winter |
| held_out_ci95_low, held_out_ci95_high, compared_ci95_low, compared_ci95_high | 95% ranges of those two shares, resampling states |
| held_out_cant_tell, compared_cant_tell | 0–1. No hit seen, but a reading was missing |
| difference, ci95_low, ci95_high | share_held_out minus share_compared, with a 95% range resampling states |

## accuracy_coverage.csv (1 row) — how much of the country the state stand-in test covers (added Dec 23 2026)
| Column | Meaning |
|---|---|
| check | state_stand_in = the state_others / ALL row of coverage_fallback.csv |
| county_weeks_graded, county_weeks_with_reading | County-week-virus readings that could be tested (at least 2 other counties in the state), and all readings |
| counties_graded, counties_all | Counties tested, and all counties in the 50 states + DC (Census 2020) |
| share_people_in_graded_counties | 0–1. Share of the 2020 US population living in the tested counties. The test says nothing about anyone else |
Note: this uses the Dec 11 2026 county table that the test was run on. The published county_week.csv is a week newer and has about 2,000 more rows.

## Snapshot
Built from CDC snapshot 2026-12-18 (pulled 2026-12-18T21:04:26). CDC's own files were last updated 2026-12-18 11:00. replication.csv, by_regimen.csv, coverage_gaps.csv and coverage_fallback.csv are the frozen Dec 11 2026 versions (not rebuilt weekly). sensitivity.csv, cycles.csv, held_out.csv and accuracy_coverage.csv were built on Dec 23 2026 and are not rebuilt weekly either. CDC revises old weeks when it refreshes, so a newer pull can differ from an older one (see VALIDATION.md).
