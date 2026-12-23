# WORDING — final patient-facing sentences (ct3, Dec 18 2026)

51 lines. Reading level = Flesch-Kincaid grade, computed by `build_wording.py` (word/sentence/syllable count; syllables are a simple estimate, so treat ±0.5 as noise). **Mean 1.9, worst 7.6.** Goal: 6th grade or lower.
Words in [brackets] are filled by the app. Each line is tied to a rule id in `rules.json`/`RULES.md` and a source. Nothing here is medical advice; a nurse should read every line before it ships.
Source of truth is `wording_data.py`; this file is generated. Spanish: `WORDING-ES.md`.

**Nurse: please check** — Is each sentence true and safe? Is anything missing from the fever card? Is "germ-fighting white blood cells" clear to a patient?


## Day states

| id | sentence | FK | rule id(s) | source |
|---|---|---|---|---|
| day-extra | Extra care day. Your counts may be low, and flu is high near you this week. Here is what you can do. | -0.4 | nadir-cdc + virus-weekly | CDC neutropenia page; CDC NWSS (ct2) |
| day-low | Low-count day. For many people, germ-fighting white blood cells are lowest about now. | 3.1 | nadir-cdc | CDC neutropenia page |
| day-low-team | Low-count day, from your care team. | -1.1 | override-care-team | planner Dec 18 (a) |
| day-chemo | Chemo day. We call this Day 0. Day 1 is the next day. | -1.2 | (app label) | DESIGN.md |
| day-cold | Cold care day. Cold air, drinks and objects can hurt your hands, feet and mouth. | -0.1 | cold-window, cold-avoid | oxaliplatin label; PMID 26282635 |
| day-none | Not one of your usual low-count days on this calendar. Serious infections can still happen on any day. | 4.1 | LIMITS #2; fever-call | CDC fever page |
| day-cant-tell | I can't tell. Ask your care team. | -2.4 | LIMITS #1 | (app wording) |

## Actions

| id | sentence | FK | rule id(s) | source |
|---|---|---|---|---|
| act-mask | Wear a mask if you go out. Wear one at the clinic too. | -0.3 | act-mask, act-mask-clinic | ACS infections page |
| act-crowds | Skip big crowds. Stay away from people who are sick or have a cold. | 0.6 | act-crowds-nci, pre-crowds | NCI infection page; OncoLink |
| act-household | Ask the people at home to keep their vaccines up to date. This helps protect you. | 1.5 | act-household-vax, pre-household-flu-shot | ACS vaccination page; CDC flu and cancer |
| act-own-vax | Ask your care team when is the best time for your own flu and COVID shots. | 3.2 | act-own-vax-timing, pre-own-vaccines | ACS vaccination page; OncoLink |
| act-fever | Fever of 100.4°F (38°C) or higher? Call your care team now. | 0.5 | fever-call | CDC fever page |
| act-no-delay | Do not put off or skip chemo to avoid a virus. If you wonder about it, talk to your care team. | 3.1 | no-delay-treatment | (app limit; advice from an expert, no public page) |

## Why lines

| id | sentence | FK | rule id(s) | source |
|---|---|---|---|---|
| why-nadir | Your white blood cell count is usually lowest about 7 to 12 days after chemo. Your care team can tell you your own days. | 3.8 | nadir-cdc, nadir-oncolink | CDC; OncoLink |
| why-nadir-wide | One page says 7 to 10 days. I show 7 to 12 so I do not warn too little. | 0.5 | nadir-oncolink-narrow | OncoLink All About Neutropenia |
| why-varies | How low your counts get, and when, differs by treatment and by person. Your chemo drugs can change the usual days. A serious infection can also happen on a day that is not marked. | 2.3 | nadir-varies | CDC neutropenia page |
| why-crowds | When your counts are low, stay away from big crowds. If you must go out, go when it is quiet. | 0.7 | pre-crowds, pre-crowds-cdc | OncoLink; CDC fact sheet |
| why-sick | Stay away from anyone who is sick, even someone in your own home. | 4.9 | pre-sick | OncoLink |
| why-hands | Wash your hands often with soap and water. Ask visitors to do the same. | 2.3 | pre-hands | CDC clean hands page |
| why-flu-shot | People who live with you or care for you should get a yearly flu shot. It helps protect you. | 1.8 | pre-household-flu-shot, pre-household-flu-cdc | ACS; CDC flu and cancer |
| why-own-vaccine | Ask your care team before you get any vaccine yourself. | 4.8 | pre-own-vaccines | OncoLink |
| why-cold | If your chemo has oxaliplatin, cold can bring tingling or pain. It is often worst around day 3 and can last up to 14 days. | 4.9 | cold-window, cold-label-onset | PMID 26282635; oxaliplatin label |
| why-cold-care | Wear a scarf and gloves outside. Skip ice and cold drinks. | -0.6 | cold-avoid | oxaliplatin label |

## Fever card

| id | sentence | FK | rule id(s) | source |
|---|---|---|---|---|
| fever-1 | A fever of 100.4°F (38°C) or higher during chemo is an emergency. | 7.6 | fever-call | CDC fever page |
| fever-2 | Call your care team now, even at night. Do not wait until morning. | 1.5 | fever-call, fever-night | CDC fever page; CDC index |
| fever-3 | You can also use the number your care team gave you. | 2.6 | (planner; J1 judge) | JUDGES-ROUND0 #9 |
| fever-4 | Tell them you are getting chemo. Ask before you take Tylenol or aspirin. | 5.1 | fever-call, LIMITS #5 | CDC fever page; OncoLink |
| fever-5 | If you cannot reach them, go to the emergency room or call 911. | 4.9 | (app's own safety wording) | LIMITS open question 1 |

## Extra care week (pending)

| id | sentence | FK | rule id(s) | source |
|---|---|---|---|---|
| xw-intro | Extra care week. Your counts may be low and flu is high near you. These things can help. | -0.8 | nadir-cdc + virus-weekly | CDC neutropenia page; CDC NWSS (ct2) |
| xw-crowds | Stay out of crowded indoor places. Stay away from people who are sick. | 3.3 | act-crowds-nci, pre-sick | NCI infection page; OncoLink |
| xw-hands | Wash your hands often. | 0.7 | pre-hands | CDC clean hands page |
| xw-air | At home, let fresh air in. Open a window if you can. | 0.5 | (no rule id yet) | NEEDS public source: NCCN patient page says avoid poorly ventilated indoor spaces; no CDC page opened for home fresh air |
| xw-mask | In a crowd, wear a mask that fits well. | -0.3 | act-mask | ACS infections page; NCCN patient page (saved: well-fitting mask) |
| xw-vax | Ask your care team which vaccines you should have. | 1.0 | act-own-vax-timing | ACS vaccination page; OncoLink |
| xw-timing | Your low days depend on your chemo. Ask your care team about yours. | 1.5 | nadir-varies | CDC neutropenia page |

## Can't tell

| id | sentence | FK | rule id(s) | source |
|---|---|---|---|---|
| noreg | You can go on without that. I will show the usual days, and say so. | 0.5 | LIMITS: must always | (app wording) |

## Virus level

| id | sentence | FK | rule id(s) | source |
|---|---|---|---|---|
| nosite | No sewer test site is near your ZIP code, so I am showing your state. | 3.6 | LIMITS #8 | CDC NWSS (ct2) |
| virus-week | Flu in your area's sewer water is [level] this week. | 3.7 | virus-weekly | CDC NWSS (ct2) |
| virus-limit | These numbers are for the whole week. They do not tell about one day, one street or one person. | 2.4 | virus-weekly, LIMITS #8 | CDC NWSS (ct2) |

## Platinum

| id | sentence | FK | rule id(s) | source |
|---|---|---|---|---|
| plat-cis | Cisplatin can make counts lowest later than 7 to 12 days. The drug label says days 18 to 23. Yours may be later. Ask your care team. | 1.5 | platinum-later-cisplatin | cisplatin label (DailyMed) |
| plat-carbo | Carboplatin can make counts lowest later than 7 to 12 days. The drug label says about day 21. Yours may be later. Ask your care team. | 2.4 | platinum-later-carboplatin | carboplatin label (DailyMed) |
| plat-short | Yours may be later. | 0.7 | platinum-later-* | labels |

## Care team days

| id | sentence | FK | rule id(s) | source |
|---|---|---|---|---|
| ov-label | My care team told me my low days. | -0.7 | override-care-team | planner Dec 18 (a) |
| ov-help | Type the first and last day after chemo. We will use your days instead of the usual 7 to 12. | 2.5 | override-care-team | planner Dec 18 (a) |
| ov-done | Using the days from your care team: day [X] to day [Y]. | 1.9 | override-care-team | planner Dec 18 (a) |
| ov-error | The first day must come before the last day. Please check your numbers. | 0.6 | override-care-team | (input check) |

## Privacy

| id | sentence | FK | rule id(s) | source |
|---|---|---|---|---|
| priv-photo | Your photo is read once and then thrown away. Only the dates you check are used. | 2.3 | photo-not-kept | planner Dec 18 (c) |
| priv-cover | Cover your name before you take the photo. | 3.8 | photo-not-kept | JUDGES-ROUND0 #6 |
| priv-share | This link does not show your ZIP code or dates in plain words. | 1.3 | share-link-opaque | planner Dec 18 (c) |
| priv-phone | Your care team's number stays on this phone. It is never sent anywhere. | 2.4 | phone-device-only | planner Dec 18 (b) |

## Footer

| id | sentence | FK | rule id(s) | source |
|---|---|---|---|---|
| foot | Low Days is not medical advice. It can't tell what is happening in your body. If you feel sick or have a fever of 100.4°F (38°C) or higher, call your care team right away. | 3.8 | LIMITS short disclaimer | CDC fever page |
| always-line | Serious infections can happen on any day, not only the marked ones. Fever 100.4°F (38°C) or higher, chills, or feeling very unwell: call your care team now, day or night. | 3.8 | fever-call | CDC fever page; expert feedback Dec 22 (an oncology nurse) |

## Lines above grade 6.5
fever-1 (7.6)

(One-sentence lines can score high because of one long word, like "oxaliplatin" or "carboplatin". Drug names stay exact.)
