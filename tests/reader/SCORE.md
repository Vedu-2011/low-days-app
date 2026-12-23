# Reader score

Written by `scripts/score-reader.ts` (2026-12-23) · today for each file = first expected date minus 3 days (the files are old, so the real 60-day rule would drop them).

## Text reader (no AI)

- Files run: **54** typed schedules (the image and PDF files are scored in the next section).
- Files passed: **52 / 54**
- Dates (calendar files): **165 / 170** exact (recall 97.1%), extras 0 (precision 100.0%)
- Drug sets right on those dates: **165 / 170**

| File | Result | Detail |
|---|---|---|
| 01-typed-folfox-new-year.txt | PASS | 6/6 dates, 6 drug sets, 0 extra |
| 02-typed-ac.txt | PASS | 4/4 dates, 4 drug sets, 0 extra |
| 03-typed-tc-iso.txt | PASS | 4/4 dates, 4 drug sets, 0 extra |
| 04-typed-carbo-paclitaxel-us.txt | PASS | 6/6 dates, 6 drug sets, 0 extra |
| 05-typed-rchop-christmas-delay.txt | PASS | 6/6 dates, 6 drug sets, 0 extra |
| 06-typed-capox-holidays.txt | PASS | 4/4 dates, 4 drug sets, 0 extra |
| 07-typed-gemcitabine-skip-week.txt | PASS | 6/6 dates, 6 drug sets, 0 extra |
| 08-typed-folfox-no-year.txt | PASS | asked for the year; month-days match |
| 09-typed-capox-drug-typo.txt | PASS | 4/4 dates, 4 drug sets, 0 extra; typo resolved to oxaliplatin |
| 10-typed-NOT-chemo-grocery.txt | PASS | rejected |
| 11-csv-folfirinox.csv | PASS | 5/5 dates, 5 drug sets, 0 extra |
| 12-csv-cisplatin-pemetrexed.csv | PASS | 4/4 dates, 4 drug sets, 0 extra |
| 13-csv-carboplatin-skipped-cycle.csv | PASS | 3/3 dates, 3 drug sets, 0 extra |
| 14-csv-ac-dose-dense.csv | PASS | 4/4 dates, 4 drug sets, 0 extra |
| 15-md-tc.md | PASS | 4/4 dates, 4 drug sets, 0 extra |
| 16-md-folfox-thanksgiving-new-year.md | PASS | 6/6 dates, 6 drug sets, 0 extra |
| 17-md-rchop-delayed.md | PASS | 6/6 dates, 6 drug sets, 0 extra |
| 18-csv-NOT-chemo-school-timetable.csv | PASS | rejected |
| 19-messy-folfox.txt | PASS | 5/5 dates, 5 drug sets, 0 extra |
| 20-messy-ac-slashes.txt | PASS | 4/4 dates, 4 drug sets, 0 extra |
| 21-messy-tc-spelled-out.txt | PASS | 4/4 dates, 4 drug sets, 0 extra |
| 22-messy-carbo-taxol.txt | PASS | 4/4 dates, 4 drug sets, 0 extra |
| 23-messy-rchop-weird-spacing.txt | PASS | 4/4 dates, 4 drug sets, 0 extra |
| 24-messy-folfirinox-notes.txt | FAIL | 3/4 dates, 3 drug sets, 0 extra |
| 31-typed-folfox-missed-cycle.txt | PASS | 3/3 dates, 3 drug sets, 0 extra |
| 32-typed-ac-delayed-one-week.txt | PASS | 4/4 dates, 4 drug sets, 0 extra |
| 33-typed-tc-delay-no-date.txt | PASS | 2/2 dates, 2 drug sets, 0 extra |
| 34-typed-carbo-paclitaxel-platinum.txt | PASS | 3/3 dates, 3 drug sets, 0 extra |
| 35-typed-cisplatin-pemetrexed-platinum.txt | PASS | 3/3 dates, 3 drug sets, 0 extra |
| 36-typed-folfirinox-cold-and-5fu.txt | PASS | 3/3 dates, 3 drug sets, 0 extra |
| 37-typed-weekly-paclitaxel.txt | PASS | 6/6 dates, 6 drug sets, 0 extra |
| 38-csv-gemcitabine-day1-day8.csv | PASS | 4/4 dates, 4 drug sets, 0 extra |
| 39-md-weekly-carbo-paclitaxel.md | PASS | 4/4 dates, 4 drug sets, 0 extra |
| 40-typed-oral-capecitabine.txt | PASS | 3/3 dates, 3 drug sets, 0 extra |
| 41-typed-oral-temozolomide.txt | PASS | rejected |
| 42-typed-radiation-only.txt | PASS | rejected |
| 43-typed-weekly-cisplatin-with-radiation.txt | PASS | 3/3 dates, 3 drug sets, 0 extra |
| 44-typed-ac-pegfilgrastim.txt | PASS | 4/4 dates, 4 drug sets, 0 extra |
| 45-typed-folfox-filgrastim-daily.txt | PASS | 2/2 dates, 2 drug sets, 0 extra |
| 46-typed-pediatric-all.txt | PASS | rejected |
| 47-typed-two-digit-years-new-year.txt | PASS | 4/4 dates, 4 drug sets, 0 extra |
| 48-typed-no-year-across-new-year.txt | PASS | asked for the year; month-days match |
| 49-typed-ambiguous-day-month.txt | PASS | 3/3 dates, 3 drug sets, 0 extra; ambiguous flagged |
| 50-csv-carboplatin-month-end.csv | FAIL | 0/4 dates, 0 drug sets, 0 extra |
| 51-typed-zip-invalid.txt | PASS | 2/2 dates, 2 drug sets, 0 extra |
| 52-typed-zip-no-sewer-site.txt | PASS | 2/2 dates, 2 drug sets, 0 extra |
| 53-messy-c1d1-notation.txt | PASS | 4/4 dates, 4 drug sets, 0 extra |
| 54-typed-override-5-to-9.txt | PASS | 2/2 dates, 2 drug sets, 0 extra; override ok |
| 55-typed-override-bad-range.txt | PASS | 2/2 dates, 2 drug sets, 0 extra; override ok |
| 56-typed-override-out-of-range.txt | PASS | 2/2 dates, 2 drug sets, 0 extra; override ok |
| 57-typed-immunotherapy.txt | PASS | rejected |
| 58-typed-stem-cell-transplant.txt | PASS | rejected |
| 59-typed-duplicate-and-far-dates.txt | PASS | 2/2 dates, 2 drug sets, 0 extra |
| 60-typed-fever-note-on-calendar.txt | PASS | 2/2 dates, 2 drug sets, 0 extra |

### Notes on the text misses (not tuned away)
- **24**: the text says "Dec 24 2027" and the answer key says 2026-12-24. The reader refuses a date more than a year away and asks if the person meant 2026-12-24. That is the right behavior. The key or the file likely has a typo.
- **50**: the file has dates but no drug name anywhere (the drug was only in the file name). The reader says it found dates but no drug and asks. It does not guess a drug.
- The parser was built while reading these same files, so this score is likely higher than on a stranger's calendar.

## AI reader (photos and PDFs): live run

Model: **claude-sonnet-5-5** · run 2026-12-23 · every date was judged by code (`verifyModelOutput`) and then compared with the answer key here. Price used: $2/M input, $10/M output (Anthropic's list price for this model; the console bill is the exact figure).

- Files run: **15** (13 calendars: 7 clean renders or PDFs and 6 degraded phone-style photos (64-69); 2 things that are not calendars).
- Dates: **52 / 52** exact (recall 100.0%). Dates returned that are not in the key: **0** (precision 100.0%).
- **Wrong dates accepted: 0.** Every date the reader returned is in the answer key.
- Drug sets right on those dates: **52 / 52**.
- Calendar files with every date and drug right: **13 / 13**. Not-a-calendar files rejected: **2 / 2**.
- "Can't tell" rate: **13 / 13** calendar files came back "check these dates" (always, by design: a photo is never trusted without the person looking). Missed dates: 0.
- Clean renders (25-30, 63): **28 / 28** dates. Degraded photos (64-69): **24 / 24** dates.
- Spend: **$0.1260** for 15 calls (33,289 input + 5,938 output tokens), about $0.0084 per file. The job cap was $5.

| File | Result | Dates | Drug sets | Wrong dates | Tokens in/out | $ |
|---|---|---|---|---|---|---|
| 25-image-folfox-new-year.png | PASS (needs_check) | 4/4 | 4/4 | 0 | 2402/248 | $0.0073 |
| 26-image-ac.png | PASS (needs_check) | 4/4 | 4/4 | 0 | 2402/232 | $0.0071 |
| 27-image-rchop.png | PASS (needs_check) | 5/5 | 5/5 | 0 | 2402/629 | $0.0111 |
| 28-image-capox.png | PASS (needs_check) | 3/3 | 3/3 | 0 | 2402/195 | $0.0068 |
| 29-image-tc-thanksgiving.png | PASS (needs_check) | 4/4 | 4/4 | 0 | 2402/508 | $0.0099 |
| 30-image-carbo-paclitaxel-delay.png | PASS (needs_check) | 4/4 | 4/4 | 0 | 2402/654 | $0.0113 |
| 61-image-NOT-chemo-grocery.png | PASS (rejected) | n/a | n/a | 0 | 1667/48 | $0.0038 |
| 62-image-NOT-chemo-school-timetable.png | PASS (rejected) | n/a | n/a | 0 | 1512/48 | $0.0035 |
| 63-pdf-ac.pdf | PASS (needs_check) | 4/4 | 4/4 | 0 | 2126/467 | $0.0089 |
| 64-photo-folfox-new-year.jpg | PASS (needs_check) | 4/4 | 4/4 | 0 | 2262/612 | $0.0106 |
| 65-photo-ac.jpg | PASS (needs_check) | 4/4 | 4/4 | 0 | 2262/232 | $0.0068 |
| 66-photo-rchop.jpg | PASS (needs_check) | 5/5 | 5/5 | 0 | 2262/669 | $0.0112 |
| 67-photo-capox.jpg | PASS (needs_check) | 3/3 | 3/3 | 0 | 2262/195 | $0.0065 |
| 68-photo-tc-thanksgiving.jpg | PASS (needs_check) | 4/4 | 4/4 | 0 | 2262/520 | $0.0097 |
| 69-photo-carbo-paclitaxel-delay.jpg | PASS (needs_check) | 4/4 | 4/4 | 0 | 2262/681 | $0.0113 |

### AI reader vs text reader
| | Dates exact | Precision | Files all-right | Notes |
|---|---|---|---|---|
| Text reader (no AI), 54 text files | **165 / 170** (97.1%) | 100.0% | 52 / 54 | free, instant; built while reading these same files |
| AI reader, 15 image and PDF files | **52 / 52** (100.0%) | 100.0% | 15 / 15 | $0.1260 for the whole run; every result still says "check these dates" |

These are different files (typed text for the text reader, pictures for the AI reader), so the two numbers are close cousins, not a head-to-head. The text reader's misses are typed edge cases (a year typo, a missing drug); the AI reader was not tried on those.

### What this does and does not show
- The files are **made-up** calendars drawn by a script. 25-30 and 63 are clean renders, not phone photos. 64-69 are the same schedules made to look like a phone photo (tilted 3-5 degrees, dim, blurred, noisy, JPEG quality 55, dark table behind). Real photos of real clinic printouts (glare, folds, handwriting) can be worse, so treat this as an upper-ish bound.
- 15 files, one run each. A model is not perfectly repeatable, so this is a sample, not a guarantee.
- The 6 photos are the same schedules as six of the clean renders, so the real sample is about 7 different schedules, not 13. Missing-year, ambiguous-format, handwritten and typo cases were not run through the AI reader.
- "Today" for each file was set to 3 days before its first expected date (same as the text score). With the real date, an old schedule would be partly dropped by the 60-day rule, so this score is about reading, not about that rule.
- The app's date safety does not rest on this score: a photo always ends at a "check these dates" screen, and the person confirms each date before anything is used.
- No prompt or reader code was changed in response to these results; the reader was run as it stood at the start of the job.
