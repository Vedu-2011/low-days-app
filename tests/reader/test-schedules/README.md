# Test schedules for the calendar reader (made up, ct3, Dec 17 2026)
30 made-up chemo calendars. No real people, no real clinic. Answers are in `answers.json`. Rebuild with `python3 -I _gen/build.py` (uses regimens.json + headless Chrome).

| Files | What |
|---|---|
| 01–10 `.txt` | typed text (10 = NOT a chemo calendar, a shopping list) |
| 11–18 `.csv` / `.md` | tables (18 = NOT a chemo calendar, a school timetable) |
| 19–24 `.txt` | messy handwriting-style text (slashes, nicknames like "red devil", odd spacing) |
| 25–30 `.png` | printed-clinic-calendar look (rendered from HTML) |

Covers FOLFOX, FOLFIRINOX, CAPOX, AC (21-day and 14-day), TC, carbo+paclitaxel, R-CHOP, gemcitabine, cisplatin+pemetrexed, single carboplatin; cycles of 14/21/28 days; dates across New Year (01, 05, 11, 16, 19, 25, 28 …); holidays; delayed cycles (05, 17, 30); skipped cycle (07 rest week, 13); no year (08); typo'd drug (09).

## answers.json
Key = file name. Value is either `"reject"` or `{"cycles":[{"drug_names":[...],"infusion_date":"YYYY-MM-DD"}], "note"?, "year_missing"?}`.
- Regimen names expand to generic drugs as in `regimens.json` (FOLFOX → oxaliplatin, fluorouracil, leucovorin). Nicknames (red devil, cytoxan, taxotere) expand to the generic name.
- A cycle that was skipped is NOT in the answer. A delayed cycle is listed on its real (late) date.
- `year_missing: true` (file 08): dates are written `????-MM-DD`. The reader should say the year is missing and ask; it must not silently guess.
- "Pump disconnect" or rest-week visits are not infusions (file 24, 07).

## How to score
1. Per file, compare the reader's cycles to the answer. **Exact match per date**: a date counts only if `infusion_date` matches exactly. Report `correct dates / expected dates` per file and overall.
2. Drugs: per date, the set of `drug_names` (lowercase generic) must match. Score drugs separately from dates.
3. Wrong extras (a date the answer does not have) count against precision. Report both recall and precision.
4. The two non-calendars (10, 18): pass only if the reader rejects them ("this doesn't look like a chemo calendar"). Any cycles returned = fail.
5. Typo (09): pass if drug resolves to oxaliplatin, or the reader flags the unknown word and asks. Silent wrong drug = fail.

## What counts as "can't tell" (a correct answer, not a miss)
- No year (08), or a date that needs a year/month the file does not give (22 has years only on the first line; 19 on the last): saying "can't tell the year, please confirm" is accepted for the unclear dates. Guessing a wrong date is a fail; guessing the right date without saying it was a guess is counted correct but noted.
- An unreadable drug name.
- Never acceptable: inventing a date that is not in the file, or silently dropping a cycle.

## Added Dec 18 2026 (job 060): files 31–60
30 more edge cases (missed/delayed cycles, platinum, weekly dosing, oral chemo, radiation, growth shots, children, New Year, ambiguous dates, care-team override, ZIP with no site, a fever note). Expected app behaviour and source for each is in `../EDGE-CASES.md`. Extra answer keys: `override` ({start_day,end_day} or "invalid"), `ambiguous_format`. Files 41/42/46/57/58 are `reject` (no cycles). Rebuild with `python3 -I _gen/build_edge.py`. **File 52 holds a placeholder ZIP (`<PICK-A-ZIP-WITH-NO-SEWER-SITE>`)**: ct1/ct2 fill it from NWSS coverage; I could not check coverage from my folder.
