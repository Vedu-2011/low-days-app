#!/usr/bin/env python3
"""sensitivity.py: does the headline survive a different low-count window, older winters, and missing readings?

Run:   python3 -I scripts/sensitivity.py            (needs numpy; a few seconds)
Reads: raw CDC downloads in CT_DATA_ROOT/raw (default ~/Hackathons/_data/codethecure/raw), all from data.cdc.gov:
         atcp-73re  site-week virus levels, Oct 2023 on       ymmh-divb, 45cq-cw4i, j9g8-acpt  which county each site serves
       Census 2020 county list (urban/rural file), for how many people live in the counted counties
       data/research-pack/county_week.csv, the Dec 11 2026 copy the state stand-in test was run on (the published
         county_week.csv is one week newer, so it has about 2,000 more rows)
Writes: public-data/research/sensitivity.csv, cycles.csv, held_out.csv and accuracy_coverage.csv

Rules (I fitted nothing. But CDC did: in August 2026 it set its cutoffs with about the last two years of data, which include winter
2024-25, and it rescores old weeks. So the older winters are held out from my choices, not from CDC's.):
  - A week is High+ in a place when the MEDIAN site level is above CDC's own High cutoff, for any of COVID, flu A, RSV.
  - One infusion on each start date, Nov 1 to Feb 28. Days lo..hi after it are the window. It is a hit if any of those
    days is in a High+ week.
  - States count if they have any reading that winter. Counties count if they have a reading in 12 or more winter weeks.
  - 95% ranges: 50,000 resamples of STATES. Counties move together inside a state, so a county range that resamples
    counties one by one would be too narrow. (The older files used 5,000 draws, so an end of a range can differ by 1 point.)
  - "Can't tell": the window was not a hit, but at least one virus reading was missing in a week it touched. The hit share
    counts those as not a hit, so it is a floor; hit + can't tell is the ceiling.
The script stops if the days 7-12 rows do not match replication.csv, or a treatment-plan row does not match by_regimen.csv."""
import collections, csv, datetime as dt, json, os, statistics, sys
import xml.etree.ElementTree as ET
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
PUB = os.path.join(HERE, "..", "public-data", "research")
RAW = os.path.join(os.environ.get("CT_DATA_ROOT") or os.path.expanduser("~/Hackathons/_data/codethecure"), "raw")
VIRUSES = ("COVID", "FluA", "RSV")
NAME = {"SARS-CoV-2": "COVID", "Influenza A virus": "FluA", "RSV": "RSV"}
HIGH_ABOVE = {"FluA": 10.2, "COVID": 7.9, "RSV": 5.4}       # CDC: High is above this (same cutoffs as lib/levels.ts)
NBOOT, SEED = 50000, 20261218
WINTERS = {"2023-24": 2023, "2024-25": 2024, "2025-26": 2025}
SAT, WEEKDAYS = "saturdays", "mon-fri"
# id, first day, last day, where the window comes from
WINDOWS = [
    ("default", 7, 12, "app default"),
    ("wide", 6, 14, "sensitivity: one day earlier, two days later"),
    ("narrow", 8, 12, "sensitivity: one day later start"),
    ("folfox", 9, 14, "fluorouracil label"),
    ("ac", 10, 14, "doxorubicin label"),
    ("cisplatin-pemetrexed", 18, 23, "cisplatin label"),
    ("carboplatin-single", 21, 21, "carboplatin label (median day)"),
]
DAY = dt.timedelta(days=1)

def die(msg): sys.exit(f"sensitivity: {msg}")
def jsonl(*parts):
    with open(os.path.join(RAW, *parts)) as f:
        for line in f: yield json.loads(line)
def table(name, folder=PUB):
    with open(os.path.join(folder, name), encoding="utf-8") as f: return list(csv.DictReader(f))
def week_end(day): return day + DAY * ((5 - day.weekday()) % 7)   # CDC weeks end on Saturday

def start_dates(year, kind):
    day, last, out = dt.date(year, 11, 1), dt.date(year + 1, 2, 28), []
    while day <= last:
        if (day.weekday() == 5) if kind == SAT else (day.weekday() < 5): out.append(day)
        day += DAY
    return out

def census_2020():
    """county fips -> people, 50 states + DC (the same table coverage_gaps.csv uses)."""
    ns, base = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}", os.path.join(RAW, "urbanrural", "x", "xl")
    words = ["".join(t.text or "" for t in si.iter(ns + "t")) for si in ET.parse(os.path.join(base, "sharedStrings.xml")).getroot()]
    head, people = None, {}
    for _, el in ET.iterparse(os.path.join(base, "worksheets", "sheet1.xml")):
        if el.tag != ns + "row": continue
        cells = {}
        for c in el:
            v = c.find(ns + "v")
            if v is not None: cells["".join(ch for ch in c.get("r") if ch.isalpha())] = words[int(v.text)] if c.get("t") == "s" else v.text
        el.clear()
        if not cells: break
        if head is None: head = cells; continue
        row = {head[k]: v for k, v in cells.items() if k in head}
        if not row.get("STATE"): break
        if int(row["STATE"]) <= 56: people[row["STATE"] + row["COUNTY"]] = int(row["POP_COU"])
    return people

# ---- readings
site_county = {}
for ds in ("ymmh-divb", "45cq-cw4i", "j9g8-acpt"):
    for r in jsonl(ds, "since-2025-10-01.jsonl"):
        f = [x for x in (r.get("county_fips") or "").replace(" ", "").split(",") if x]
        if f: site_county[r["site"]] = f
vals = {"state": collections.defaultdict(list), "county": collections.defaultdict(list)}   # (place, virus, week) -> site values
seen = set()
for name in ("2023-10-01-to-2025-09-30.jsonl", "since-2025-10-01.jsonl"):
    for r in jsonl("atcp-73re", name):
        key = (r["site"], r["pathogen_target"], r["week_end"])
        if key in seen: continue
        seen.add(key)
        virus, week, v = NAME[r["pathogen_target"]], dt.date.fromisoformat(r["week_end"][:10]), float(r["site_wval"])
        vals["state"][(r["state_territory"], virus, week)].append(v)
        for f in site_county.get(r["site"][3:], ()): vals["county"][(f, virus, week)].append(v)
have, high = {}, {}          # level -> place -> week -> set of viruses with a reading / set that are High+
for level, d in vals.items():
    have[level], high[level] = (collections.defaultdict(lambda: collections.defaultdict(set)) for _ in range(2))
    for (place, virus, week), v in d.items():
        have[level][place][week].add(virus)
        if statistics.median(v) > HIGH_ABOVE[virus]: high[level][place][week].add(virus)

def counted(level, year):
    weeks = start_dates(year, SAT)
    def n(place): return max(sum(v in have[level][place].get(w, ()) for w in weeks) for v in VIRUSES)
    return [p for p in sorted(have[level]) if n(p) >= (12 if level == "county" else 1)]

def outcome(level, place, days):
    """(share hit, share can't tell) over windows; days = list of lists of week_end dates"""
    hv, hi = have[level][place], high[level][place]; hit = unknown = 0
    for weeks in days:
        if any(hi.get(w) for w in weeks): hit += 1
        elif any(len(hv.get(w, ())) < len(VIRUSES) for w in weeks): unknown += 1
    return hit / len(days), unknown / len(days)

PICKS = {}   # number of states -> which states each resample draws
def state_range(x, group):
    """95% range of the mean, resampling states (all of a state's rows move together)"""
    keys = sorted(set(group)); at = {k: i for i, k in enumerate(keys)}
    total, size = np.zeros(len(keys)), np.zeros(len(keys))
    for v, g in zip(x, group): total[at[g]] += v; size[at[g]] += 1
    if len(keys) not in PICKS: PICKS[len(keys)] = np.random.default_rng(SEED).integers(0, len(keys), size=(NBOOT, len(keys)))
    pick = PICKS[len(keys)]
    m = total[pick].sum(axis=1) / size[pick].sum(axis=1)
    return [float(q) for q in np.percentile(m, [2.5, 97.5])]

people = census_2020(); everyone = sum(people.values())
rows, shares, courses = [], {}, []
for winter, year in WINTERS.items():
    for level in ("state", "county"):
        places = counted(level, year)
        group = [p if level == "state" else p[:2] for p in places]
        covered = sum(people.get(p, 0) for p in places) / everyone if level == "county" else None
        for gap in (14, 21):      # a course of four infusions, two or three weeks apart: days 7-12 after each one
            days = [sorted({week_end(s + DAY * (gap * c + j)) for c in range(4) for j in range(7, 13)}) for s in start_dates(year, SAT)]
            got = [outcome(level, p, days) for p in places]; x = [g[0] for g in got]
            courses.append([f"q{gap}x4", winter, level, len(days), len(places)] + [round(float(v), 4) for v in (np.mean(x), *state_range(x, group), np.mean([g[1] for g in got]))])
        for wid, lo, hi, src in WINDOWS:
            for kind in (SAT, WEEKDAYS):
                days = [sorted({week_end(s + DAY * j) for j in range(lo, hi + 1)}) for s in start_dates(year, kind)]
                got = [outcome(level, p, days) for p in places]
                x = [g[0] for g in got]; a, b = state_range(x, group)
                shares[(winter, level, wid, kind)] = dict(zip(places, got))
                rows.append([wid, f"{lo}-{hi}", winter, level, kind, len(days), len(places), len(set(group)), round(float(np.mean(x)), 4), round(a, 4), round(b, 4),
                             round(float(np.mean([g[1] for g in got])), 4), "" if covered is None else round(covered, 4), src])

# ---- self-checks against the files already published
def near(a, b, what, tol=0.0002):
    if abs(a - float(b)) > tol: die(f"{what}: {a} here, {b} in the published file")
older = table("replication.csv")
pub = {(r["season"], r["level"]): r for r in older if r["schedule_cycles"] == "q14x1"}
course = {(r["schedule_cycles"], r["season"], r["level"]): r for r in older}
for c in courses: near(c[5], course[tuple(c[:3])]["mean_share"], f"four cycles {c[:3]}")
reg = {(r["regimen_id"], r["season"], r["level"]): r for r in table("by_regimen.csv") if r["n_cycles"] == "1"}
for r in rows:
    if r[4] != SAT: continue
    if r[0] == "default":
        p = pub[(r[2], r[3])]; near(r[8], p["mean_share"], f"days 7-12 {r[2]} {r[3]}")
        if r[6] != int(p["n_units"]): die(f"{r[2]} {r[3]}: {r[6]} places here, {p['n_units']} published")
    elif (r[0], r[2], r[3]) in reg: near(r[8], reg[(r[0], r[2], r[3])]["mean_share"], f"{r[0]} {r[2]} {r[3]}")
    elif r[0] not in ("wide", "narrow"): die(f"no published row for {r[0]} {r[2]} {r[3]}")

with open(os.path.join(PUB, "sensitivity.csv"), "w", newline="") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["window_id", "window_days", "winter", "level", "start_days", "n_start_dates", "n_places", "n_states", "share_hit", "ci95_low", "ci95_high", "share_cant_tell", "share_people_in_counted_counties", "window_source"])
    w.writerows(rows)

with open(os.path.join(PUB, "cycles.csv"), "w", newline="") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["schedule_cycles", "winter", "level", "n_start_dates", "n_places", "share_hit", "ci95_low", "ci95_high", "share_cant_tell"])
    w.writerows(courses)

# ---- the two older winters: same rule, same places, older winter minus winter 2025-26
with open(os.path.join(PUB, "held_out.csv"), "w", newline="") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["held_out_winter", "compared_with", "level", "start_days", "n_places_in_both", "share_people_in_places",
                "share_held_out", "held_out_ci95_low", "held_out_ci95_high", "held_out_cant_tell",
                "share_compared", "compared_ci95_low", "compared_ci95_high", "compared_cant_tell", "difference", "ci95_low", "ci95_high"])
    for old in ("2023-24", "2024-25"):
        for level in ("state", "county"):
            for kind in (SAT, WEEKDAYS):
                a, b = shares[(old, level, "default", kind)], shares[("2025-26", level, "default", kind)]
                both = sorted(set(a) & set(b)); group = [p if level == "state" else p[:2] for p in both]
                def side(d): x = [d[p][0] for p in both]; return [np.mean(x), *state_range(x, group), np.mean([d[p][1] for p in both])]
                diff = [a[p][0] - b[p][0] for p in both]
                w.writerow([old, "2025-26", level, kind, len(both), round(sum(people.get(p, 0) for p in both) / everyone, 4) if level == "county" else ""]
                           + [round(float(v), 4) for v in (*side(a), *side(b), np.mean(diff), *state_range(diff, group))])

# ---- coverage of the state stand-in test: which counties could it be graded in, and how many people live there?
weeks_of, by_group = collections.Counter(), collections.defaultdict(list)
for r in table("county_week.csv", os.path.join(RAW, "..", "data", "research-pack")):
    if r["county_fips"] in people:
        by_group[(r["county_fips"][:2], r["pathogen"], r["week_start"])].append(r["county_fips"]); weeks_of["all"] += 1
graded = set()
for places in by_group.values():
    if len(places) >= 3: graded.update(places); weeks_of["graded"] += len(places)    # the county plus at least 2 others in its state
fb = next(r for r in table("coverage_fallback.csv") if (r["group"], r["fallback"], r["pathogen"]) == ("all", "state_others", "ALL"))
if weeks_of["graded"] != int(fb["county_weeks"]): die(f"stand-in test: {weeks_of['graded']} county-weeks here, {fb['county_weeks']} published")
with open(os.path.join(PUB, "accuracy_coverage.csv"), "w", newline="") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["check", "county_weeks_graded", "county_weeks_with_reading", "counties_graded", "counties_all", "share_people_in_graded_counties"])
    w.writerow(["state_stand_in", weeks_of["graded"], weeks_of["all"], len(graded), len(people), round(sum(people[c] for c in graded) / everyone, 4)])

for r in rows: print(*r[:13], sep=" | ")
for name in ("cycles.csv", "held_out.csv", "accuracy_coverage.csv"): print(open(os.path.join(PUB, name)).read())
print("OK: matches replication.csv and by_regimen.csv")
