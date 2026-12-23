# REPLICATION — does the "overlap" headline hold in other winters? (Dec 18 2026)
Numbers: replication.csv and by_regimen.csv. The script is not in this download. The old weeks are public CDC data (dataset atcp-73re, week_end 2023-10-01 to 2025-09-30, 283,544 rows).
Not medical advice. This counts weeks in wastewater, not anyone's blood counts.

## Method (same steps as the main headline)
- A week is "High+" for a state or county when the MEDIAN site WVAL there is High or Very High (any of COVID, Flu A, RSV).
- One infusion on each Saturday from Nov 1 through Feb 28. A window of days 7–12 after the infusion "touches" a week if any window day falls in it.
- Winters: 2025–26 = 18 Saturdays (Nov 1 – Feb 28), 2024–25 = 17 (Nov 2 – Feb 22), 2023–24 = 17 (Nov 4 – Feb 24). Same rule, calendar gives 17 or 18.
- Check: the 2025–26 rows reproduce the old headline exactly: state 54% (n=52), county 60% (n=788), 4-cycle 84% / 91%.
- 95% CI = percentile bootstrap, 5,000 resamples of the states (or counties), seed 20261218. Counties in one state are not independent, so county CIs are too narrow (the earlier cluster bootstrap by state in v2_headline_out.txt gave 54–66% for the 2025–26 county number, not 58–61%).
- Counties need data in ≥12 of the winter weeks.

## 1. Replication (one infusion, day 7–12 window)
| Winter | States: share of start weeks that touch a High+ week | Counties |
|---|---|---|
| 2023–24 | **91%** (CI 87–94), n=50 | **82%** (80–84), n=676 |
| 2024–25 | **81%** (76–86), n=51 | **76%** (74–78), n=763 |
| 2025–26 | **54%** (48–61), n=52 | **60%** (58–61), n=788 |

Courses (states / counties), every 14 or 21 days:
| Winter | q14 × 4 cycles | q14 × 6 | q21 × 4 | q21 × 6 |
|---|---|---|---|---|
| 2023–24 | 94% / 92% | 95% / 93% | 94% / 91% | 96% / 92% |
| 2024–25 | 98% / 93% | 98% / 94% | 98% / 93% | 98% / 94% |
| 2025–26 | 84% / 91% | 87% / 93% | 86% / 90% | 88% / 92% |
(full table with CIs: replication.csv)

## 2. What held, what did not
- HELD: the direction. In all three winters a window touches a High+ week more often than not for most units, and a multi-cycle course almost always does (84–98% for 4 cycles at state level, 90–93% at county level).
- DID NOT HOLD: the size of the one-infusion number. 54% is the LOW end. It was 91% and 81% in the two earlier winters. I did not count High+ weeks for the older winters, so I can't say why 2025–26 was lower. So "54%" must not be sold as a typical winter. Honest line: "In three recent winters, a single infusion's window touched a High+ week 54% to 91% of the time."
- The spread between winters (54–91%) is far larger than the CI inside one winter (about ±6 points). The winter, not sampling noise, is the main uncertainty.
- County and state numbers move together, but not in lockstep: in 2023–24 counties (82%) were below states (91%); in 2025–26 counties (60%) were above states (54%).

## 3. By regimen (its own nadir window, from rules/regimens.json quotes)
Windows are day offsets after each infusion. A regimen's window comes only from a drug-label quote saved in rules/regimens.json; where no label gives days the default 7–12 is used and marked "default". Cycle length comes from regimens.json; regimens with no cycle length (gemcitabine, carboplatin + paclitaxel) are shown for a single infusion only. Single infusion, state level (CI) | 4 cycles:
| Regimen (window) | 2023–24 | 2024–25 | 2025–26 | 2025–26, 4 cycles / 6 cycles |
|---|---|---|---|---|
| Default 7–12 (also CAPOX, capecitabine, TC, gemcitabine: no label days) | 91% (87–94) | 81% (76–86) | 54% (47–61) | 84% / 87% (q14), 86% / 88% (q21) |
| FOLFOX, FOLFIRINOX, 5-FU nadir 9–14 (q14) | 84% (79–88) | 76% (70–81) | 45% (38–51) | 77% / 80% |
| AC, R-CHOP, doxorubicin nadir 10–14 (q21) | 84% (79–88) | 76% (70–81) | 45% (38–51) | 78% / 80% |
| Cisplatin + pemetrexed, cisplatin nadir days 18–23 (q21) | 86% (82–90) | 85% (80–90) | 58% (51–65) | 81% / 82% |
| Carboplatin alone, median nadir day 21 (q28) | 81% (76–86) | 77% (72–83) | 46% (39–52) | 73% / 74% |
| Carboplatin + paclitaxel, paclitaxel median nadir day 11 | 84% (79–89) | 76% (70–81) | 45% (38–51) | single only |
| Carboplatin + paclitaxel, carboplatin median nadir day 21 | 81% (76–86) | 77% (71–83) | 46% (39–52) | single only |
Reading it: the winter matters far more than the regimen. The regimen windows differ from each other by up to about 13 points in one winter; winters differ by up to 37. Counties and 2-cycle values: by_regimen.csv (277 rows; 2-, 4-, 6-cycle generic q14 / q21 rows are named generic-q14 / generic-q21).
Caveats: (a) the label sentences say "median" or "commonly", so a 1- or 6-day window is my modelling choice, not a clinical rule; (b) TC, CAPOX, capecitabine and gemcitabine have NO label days in regimens.json, so they equal the default; (c) a 21-day-nadir window on a q21 schedule reaches the next infusion day — I still only ask whether wastewater was High+ then.

## 4. Limits (say them out loud)
1. History is re-scored each August: old winters here use CDC's Aug 2026 method and cutoffs, not what CDC's site showed then. Old rows were pulled Dec 18; the Oct 2025+ rows are the Dec 11 pull (some weeks may have been re-scored in between; the 2025–26 check still matched exactly).
2. County map: a WVAL site is matched to a county through the three sample sets I pulled (Oct 2025 onward). Sites that stopped reporting before Oct 2025 have no county. Share of site-weeks with a county: 87% (rows from Oct–Dec 2023), 91% (2024), 100% (2025+). So older county numbers cover somewhat fewer counties (676 and 763 vs 788) and the county mix differs between winters.
3. Network grew: fewer sites in 2023–24 than now; a week with no data counts as NOT High (lower bound), so the early numbers are, if anything, low.
4. A High+ week in wastewater is not a High+ risk for a person. The 7–12 window is a "usual range" default, not a medical claim. Never say "your" risk.
5. 3 winters is a small sample of winters.
