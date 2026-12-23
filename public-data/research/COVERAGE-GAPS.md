# Who the wastewater map misses (Dec 18 2026)
Not medical advice. Counts people, not risk. The scripts are not in this download.
Files: `coverage_gaps.csv` (one row per state + US total), `coverage_fallback.csv` (error of the fallbacks), `coverage_gaps_chart.png`.

## What "covered" means here
A county is **covered** if at least one CDC wastewater site has a WVAL row for it any week since Oct 1 2025 (the 861 counties in `county_week.csv`; 859 are in the 50 states + DC). A site that serves several counties counts for each (CDC's own county list). **"Recent"** = a site reported in the last 3 weeks for COVID, flu A or RSV (`coverage-*.json`, 676 counties).
People = Census 2020 county population (the 2020 Census, same file as the urban/rural split). Scope: 50 states + DC only (3,143 counties, 331.4 million people). Guam, the Virgin Islands and the other territories are left out.
Why 2020 and not the 2024 estimates: CDC still lists Connecticut by its old 8 counties, while the 2024 estimates use new planning regions. The 2020 file keeps the old counties, so the join works.

## 1. How many people have no site in their county
| | People with no site in their county | Counties with a site |
|---|---|---|
| Any time since Oct 2025 | **28.1%** (93.1M of 331.4M) | 859 of 3,143 |
| Reporting in the last 3 weeks | **38.4%** | 676 of 3,143 |

**Urban vs rural** (Census 2020 urban-area counts: "urban" = people living in a Census urban area, "rural" = everyone else; "mostly urban" county here = 50% or more of its people in urban areas, my cut, not a quoted Census term):
| Group | No site in county (any time) | No site (last 3 weeks) |
|---|---|---|
| Urban people (265M) | 20.5% | 31.6% |
| **Rural people (66M)** | **58.5%** | **65.8%** |
| Counties that are mostly urban (1,133) | people 20.4%; counties 46.3% | people 31.5%; counties 56.0% |
| Counties that are mostly rural (2,010) | people 74.8%; counties 87.5% | people 80.6%; counties 91.1% |
| Completely rural counties, 0% urban (1,105) | people 95.5%; counties 97.5% | people 97.2% |

So a rural person is about **2.9 times** as likely as an urban person to have no site in their county (58.5% vs 20.5%).

**Largest gaps by state** (see `coverage_gaps.csv`):
- Most people with no site in their county: **FL 13.4M (62%)**, **TX 11.1M (38%)**, GA 5.0M (47%), LA 4.3M (92%), NC 4.2M (40%), TN 4.1M (60%), MD 3.3M (53%), MI 3.1M (31%), PA 3.0M (23%), AL 2.8M (55%).
- Biggest share: **ND 100% (no site ever in CDC's data)**, LA 92%, MT 85%, MS 79%, AR 71%, FL 62%, SD 62%, TN 60%, OK 57%, WY 57%.
- Best covered: NY 0.5%, CA 3.1% (most people live in a covered county).
- A ZIP-code area (Census ZCTA) is mapped to the county that holds most of its land. **51.8% of ZIP areas (17,423 of 33,642) have a main county with no site.** By area, not people (ZCTAs are not weighted by people; the people share is 28.1%, because most people live in covered city counties).
Careful: "no site in the county" is not "no data nearby". A neighboring county's plant may be the closest real signal. This file does not measure distance.

## 2. What the app should show for a ZIP with no county site
Test: for every covered county and week, pretend the county is unknown. Predict its level (Very Low…Very High, CDC cutoffs) from (a) **the median of the other covered counties in its state** (needs at least 2 others) or (b) **the median of all other states' counties** (national). Compare with what the county really reported. 130k county-weeks, 3 viruses.
| Fallback | Same level as the county | Within 1 level | High/Very High weeks it missed | Weeks it called High when county was not |
|---|---|---|---|---|
| **State (rest of state)** | **68.0%** | **88.2%** | **57.3%** | 3.6% |
| National | 60.6% | 83.2% | 92.5% | 0.9% |
(High/Very High = 12.8% of county-weeks.) By virus, state fallback same-level: COVID 55.6%, flu A 77.4%, RSV 72.5%; High+ missed: COVID 50.7%, flu A 69.0%, RSV 61.9%. Mostly rural counties: 68.4% same level, 65.9% of High+ weeks missed. Mostly urban: 67.8% and 54.6%.

What the numbers say:
1. **State is clearly better than national** (68% vs 61% same level; High+ missed 57% vs 93%). Use state, never national.
2. **A state number is still wrong about 1 week in 3**, and it **misses more than half of the weeks when the county was really High+** (it smooths peaks). It rarely cries wolf (3.6%).
3. So a state fallback must never read as "your area is low." Suggested app wording (plain words, no new claim): "No wastewater site in your county. This is the level for the rest of [State]. Your county can be higher or lower. Ask your care team." Show the level in a different style from a real county reading (for example dashed, labeled "state-wide"), and when the state says Low/Very Low say "can't tell for your county", not "low".
4. If a state has fewer than 2 other covered counties (ND has none), say **"can't tell"** and show nothing instead of a level.
5. If the nearest county is covered, show it as "nearest site: [county]" only if I test that too (not tested here, see open questions).

## Limits
- Coverage is judged from CDC's NWSS rows since Oct 2025, only the sites that publish county codes in the three sample-level sets. A site CDC cannot link to a county (10 site-weeks) is not counted.
- "Leave one county out" is a proxy. Real uncovered counties are not random (more rural), so real error is probably somewhat worse than the 68% for covered counties, since covered counties are bigger and more urban on average.
- The level is the median WVAL of all sites in the county that week, as in the rest of the pack. Neighbor-county fallback was not tested.
- Urban/rural uses 2020 Census boundaries; sites and the population have moved since.

## Sources (all opened and downloaded)
- Census 2020 urban/rural by county: https://www2.census.gov/geo/docs/reference/ua/2020_UA_COUNTY.xlsx (also gives 2020 population). Urban/rural = the file's POP_URB / POP_COU columns (Census 2020 urban areas).
- ZCTA-to-county relationship file: https://www2.census.gov/geo/docs/maps-data/data/rel2020/zcta520/tab20_zcta520_county20_natl.txt
- CDC NWSS WVAL (atcp-73re) and sample-level sets (ymmh-divb, 45cq-cw4i, j9g8-acpt) via data.cdc.gov; level cutoffs from CDC's WVAL page (https://www.cdc.gov/wastewater/about/wval.html).
