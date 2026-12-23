# Low Days research files
Not medical advice. Non-commercial use only (some rows come from WastewaterSCAN, CC BY-NC 4.0). Read LICENSE-AND-CREDITS.md before you share.
Data: CDC National Wastewater Surveillance System (data.cdc.gov), built from the Dec 18 2026 snapshot (188,734 site-weeks). Weeks run Sunday to Saturday.

| File | What it is |
|---|---|
| county_week.csv | Virus level by county, virus and week |
| state_week.csv | Virus level by state, virus and week |
| overlap.csv | Did the usual low days touch a High week? By county, schedule and start week |
| replication.csv | The same overlap on three winters, with 95% ranges |
| by_regimen.csv | The overlap using each treatment plan’s own usual window, three winters |
| sensitivity.csv | The overlap for seven low-count windows, three winters and two kinds of start day, with 95% ranges and the can’t-tell share |
| cycles.csv | Four infusions in a row: share of start dates that hit, three winters, with 95% ranges and the can’t-tell share |
| held_out.csv | Winters 2023–24 and 2024–25, held out from my choices, against winter 2025–26 in the same places |
| accuracy_coverage.csv | How many counties and people the ‘rest of the state’ test could be graded for |
| coverage_gaps.csv | Who has no wastewater site in their county, by state |
| coverage_fallback.csv | How wrong the ‘rest of the state’ fallback is when a county has no site |
| three_virus.csv | One virus at a time: share of start dates that hit, with 95% ranges |
| hospital_tie_summary.csv | Wastewater against patients in hospital: median state and whole-US correlation, by virus and lag |
| hospital_tie_by_state.csv | The same correlation for every state, by virus and lag |
| DATA-DICTIONARY.md | What every column means |
| LICENSE-AND-CREDITS.md | Who made the data and how you may use it |
| VALIDATION.md | How the levels and the checks were tested |
| REPLICATION.md | Three winters and the by-treatment-plan table |
| COVERAGE-GAPS.md | Who the wastewater map misses |
| numbers.json | Every number on the research pages, with the file it came from |
| CHECKSUMS.txt | SHA-256 of each file |

numbers.json lists every number printed on the /research, /data and /method pages, with the file and place it came from.
CHECKSUMS.txt lets you check a download: `shasum -a 256 <file>`.
Pictures (fig1 to fig5, PNG) are the figures on /research. The bar charts on /research and /method are drawn from numbers.json.
The code that made these files is described in DATA-DICTIONARY.md and VALIDATION.md. The pages themselves are rebuilt from these files by scripts/build-numbers.mjs.
