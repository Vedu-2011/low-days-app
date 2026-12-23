# VALIDATION — how the levels and the backtest were checked
Snapshot **2026-12-18**, newest CDC week ending **2026-12-12**.

## 1. Do my level words match CDC's? (WVAL category match)
CDC's site-level file (atcp-73re) carries its own `site_wval_category`. I recompute the word from `site_wval` with CDC's published cutoffs (https://www.cdc.gov/wastewater/about/wval.html, Step 6) and compare: **188,734 site-weeks, 0 mismatches.** A value exactly on a cutoff stays in the lower level (found in the data, not stated on CDC's page).

## 2. State level against CDC's published state level: NOT POSSIBLE, here is what I did instead
I wanted to compare 10 random state-weeks with CDC's published state level. **CDC publishes no state-level WVAL data set on data.cdc.gov** (the catalog search for wastewater / viral activity level on Dec 18 2026 returns only the site-level set atcp-73re plus the older metric sets), so that comparison could not be made. CDC's rule for a state value is the median of its sites' WVALs, so I compute it that way.
What I checked instead: 10 of 10 random state-weeks (seed 20261218) re-computed by a second, independent piece of code (plain sorted-list median over the raw site rows) match `state_week.csv` in value and level. That tests my arithmetic only, not agreement with a CDC state number.
| State | Week ending | Virus | Independent median | Table median | Table level | Match |
|---|---|---|---|---|---|---|
| NV | 2026-12-05 | COVID | 12.34 | 12.34 | Very High | yes |
| AL | 2026-01-17 | RSV | 3.82 | 3.82 | Moderate | yes |
| WV | 2026-10-17 | RSV | 1.0 | 1.0 | Very Low | yes |
| MI | 2026-06-06 | COVID | 1.21 | 1.21 | Very Low | yes |
| MN | 2026-05-23 | COVID | 1.0 | 1.0 | Very Low | yes |
| AR | 2026-11-28 | COVID | 24.8 | 24.8 | Very High | yes |
| MO | 2026-02-07 | FluA | 6.33 | 6.33 | Moderate | yes |
| RI | 2026-02-14 | COVID | 5.025 | 5.025 | Moderate | yes |
| SD | 2025-11-22 | RSV | 1.0 | 1.0 | Very Low | yes |
| IA | 2026-03-21 | RSV | 7.48 | 7.48 | High | yes |

## 3. Wastewater against hospital numbers, with intervals (bootstrap over states, 5,000 resamples, seed 20261218)
Median Spearman across states (95% interval), lag in weeks, Season A:
| Virus | States | lag 0 | lag 1 | lag 2 | lag 3 | lag 4 | best-lag counts 0/1/2/3/4 |
|---|---|---|---|---|---|---|---|
| COVID | 44 | 0.68 (0.64–0.76) | 0.76 (0.71–0.77) | 0.72 (0.64–0.78) | 0.62 (0.54–0.67) | 0.49 (0.43–0.59) | 10/17/10/2/5 |
| Flu A | 50 | 0.82 (0.78–0.86) | 0.86 (0.81–0.88) | 0.82 (0.79–0.85) | 0.74 (0.70–0.77) | 0.62 (0.57–0.67) | 9/30/10/1/0 |
| RSV | 37 | 0.73 (0.58–0.84) | 0.77 (0.58–0.86) | 0.72 (0.62–0.82) | 0.72 (0.56–0.81) | 0.64 (0.49–0.74) | 7/10/13/4/3 |
The interval says how much the answer moves between states in ONE winter. It does not cover winter-to-winter change (I have one winter). Headline intervals use the same bootstrap (resampling states for counties, because counties in one state move together).
**"Changes correlate weakly" caveat.** Levels rising and falling together over one season correlate almost by default. The stricter test, whether this week's CHANGE in wastewater matches the CHANGE in patients, is much weaker (Dec 11 run, `s2_lagcorr_out.txt`: flu about 0.45–0.55, COVID about 0.2–0.26, RSV about 0–0.2). So the link is a heads-up, not a prediction.

## 4. Cross-checks (credited)
- Three-virus check (three_virus.csv): reproduces the any-of-3 headline and splits it by virus (state COVID / RSV / any); same method, same code lineage.
- Hospital check (hospital_tie_summary.csv): a longer window (Oct 2025 – Dec 2026), all four lags nearly equal (median state rho about 0.68–0.80), so lead time could not be told. This is why the app says "move together".
- `REPLICATION.md`: three winters (2023-24, 2024-25, 2025-26): one-infusion share rises and falls by winter; this winter was the lowest of the three.
- `COVERAGE-GAPS.md`: who has no site, and the error of the state fallback.
These came from the Dec 11 files and were not re-run on the Dec 18 snapshot (stated, not hidden).

## 5. Did the Dec 18 refresh change old weeks? (yes)
| Table | Rows in both | Value or site count changed | Level changed | Old rows gone | New rows |
|---|---|---|---|---|---|
| state_week.csv | 9,494 | 791 | 91 | 0 | 151 |
| county_week.csv | 130,768 | 6,493 | 1,138 | 176 | 2,170 |
Late-arriving samples and re-scoring explain this (CDC re-scores history; labs add samples late). The tables rebuilt from the frozen Dec 11 raw files are byte-identical to the files in this pack.
**Test sample:** 42 of 60 real rows in the app's test sample still match today's files; the rest differ because the sample was cut from Dec 11 data. They match exactly against the Dec 11 files.

## 6. What was NOT tested
- Any link between wastewater level and any patient's outcome, or any causal claim.
- A forecast (the Dec 11 outlook test said do not forecast; not re-run).
- State level against a CDC-published state number (none exists as data).
- County levels against any CDC county number (CDC publishes none); counties with 1 site are noisy.
- Anything before Oct 2025 except the replication winters, and any week after 2026-12-12.
- Hospital NEW admissions (vdzy-6i9v starts Apr 2026): the backtest uses patients in hospital (mpgq-jmmr).
- Guam and the Virgin Islands in population-weighted numbers.
