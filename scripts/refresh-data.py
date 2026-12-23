#!/usr/bin/env python3
"""Weekly data refresh for Low Days (run on Fridays, after CDC updates about 11 AM Pacific). Standard library only.

  python3 -I scripts/refresh-data.py                 probe CDC; if something is new, pull + rebuild + check + publish
  python3 -I scripts/refresh-data.py --snapshot NAME rebuild from raw/snapshots/NAME (pulled first if it is missing)
  python3 -I scripts/refresh-data.py --offline       no network at all: rebuild from the newest snapshot already on disk
  python3 -I scripts/refresh-data.py --check-only    build + check in the cache, never touch public-data/levels
  python3 -I scripts/refresh-data.py --freeze        copy public-data/levels to public-data/snapshot/levels (demo video)

What it does (same steps as _data/codethecure/data/pipeline/run_all.sh, but written to a cache folder first):
  1. Probe: ask CDC for only the newest date of each of the 5 datasets (tiny calls, with a User-Agent). Nothing newer than
     the newest snapshot on disk = "up to date", stop (or rebuild from that snapshot when it was never published). The full
     pull (this season, since 2025-10-01) happens only when something is new. Raw files stay in the cache folder (outside git), never in the repo.
  2. Build tables, backtest, validation, findings and the level files into <cache>/refresh/<snapshot>/staged/levels.
  3. Check the staged files against what is published now. REFUSE (keep the old files, write a note) if
       - any series-row count, series count or raw row count dropped by more than 20%,
       - the newest CDC week goes backwards,
       - asOf is not the newest week_end in the raw CDC levels file (re-read from disk, not from the pipeline),
       - the files are missing, not valid JSON, or have no counties.
     A change in the "counties with a wastewater site" count is allowed but is written down with the county codes.
  4. Publish: the old levels folder is moved (never deleted) to <cache>/previous/, the staged one takes its place.
Same snapshot in = same bytes out (generatedAt is the snapshot's pull time, not the clock). Exit codes: 0 ok / up to date,
2 refused (old files kept), 1 error before any check.
"""
import argparse, datetime as dt, hashlib, importlib.util, json, os, shutil, subprocess, sys, urllib.parse, urllib.request

REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
HOME_DATA = os.path.expanduser("~/Hackathons/_data/codethecure")
MAX_DROP = 0.20                       # refuse when a count falls by more than this share
SIZE_FLOOR = 0.01                     # a "count" under this many rows is not a real file
UA = "Mozilla/5.0 (Low Days data refresh)"
PROBE_TIMEOUT_S = 60
LEVELS_AS_OF_DATASET = "atcp-73re"    # the CDC file the levels come from (field week_end)
DATE_FIELDS = {"ymmh-divb": "sample_collect_date", "45cq-cw4i": "sample_collect_date", "j9g8-acpt": "sample_collect_date",
               "atcp-73re": "week_end", "mpgq-jmmr": "weekendingdate"}
EXIT_OK, EXIT_ERROR, EXIT_REFUSED = 0, 1, 2


class Refused(Exception):
    """The new files failed a check. The old files stay."""


def read_json(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def sha_of_dir(root):
    """name -> sha256 for every file under root (for 'two runs byte-identical')."""
    out = {}
    for base, _, names in sorted(os.walk(root)):
        for n in sorted(names):
            p = os.path.join(base, n)
            with open(p, "rb") as f:
                out[os.path.relpath(p, root)] = hashlib.sha256(f.read()).hexdigest()
    return out


# ---------- facts about a levels folder ----------
def levels_facts(levels_dir):
    """Counts the checks compare. Raises Refused when the folder is not a usable levels folder."""
    meta_path = os.path.join(levels_dir, "meta.json")
    if not os.path.isfile(meta_path):
        raise Refused(f"{levels_dir}: meta.json is missing")
    try:
        meta = read_json(meta_path)
        counties = read_json(os.path.join(levels_dir, "counties.json"))
        states = read_json(os.path.join(levels_dir, "states.json"))
        series_rows, county_series = 0, 0
        rows_by_state, fips_in_state_files = {}, set()
        for name in sorted(os.listdir(levels_dir)):
            if len(name) == 7 and name.endswith(".json") and name[:2].isalpha() and name[:2].isupper():
                state_rows = 0
                for fips, county in read_json(os.path.join(levels_dir, name))["counties"].items():
                    fips_in_state_files.add(fips)
                    for rows in county["series"].values():
                        county_series += 1
                        state_rows += len(rows)
                rows_by_state[name[:2]] = state_rows
                series_rows += state_rows
        state_series_rows = sum(len(rows) for s in states["states"].values() for rows in s["series"].values())
        county_latest = {fips: max(p["latest_week_start"] for p in c["pathogens"].values()) for fips, c in counties["counties"].items()}
    except (OSError, ValueError, KeyError, TypeError) as e:
        raise Refused(f"{levels_dir}: cannot read the level files ({e.__class__.__name__}: {e})")
    if not counties.get("counties"):
        raise Refused(f"{levels_dir}: counties.json has no counties")
    return {
        "asOf": meta["asOf"], "newestWeekStart": meta["newestWeekStart"], "snapshot": meta.get("snapshot"),
        "county_series": county_series, "county_series_rows": series_rows, "state_series_rows": state_series_rows,
        "rows_by_state": rows_by_state, "county_latest": county_latest,
        "missing_from_state_files": sorted(set(counties["counties"]) - fips_in_state_files),
        "raw_rows": {k: v["rows"] for k, v in meta.get("datasets", {}).items()},
        "counties_with_site": sorted(counties["counties"]),
    }


def newest_week_end_in_raw(snapshot_dir):
    """Newest week_end in the raw CDC levels file, read straight from disk (independent of the pipeline)."""
    path = os.path.join(snapshot_dir, LEVELS_AS_OF_DATASET, "since-2025-10-01.jsonl")
    newest = ""
    try:
        with open(path, encoding="utf-8") as f:
            for line in f:
                value = json.loads(line).get("week_end", "")[:10]
                if value > newest:
                    newest = value
    except (OSError, ValueError) as e:
        raise Refused(f"{path}: cannot read the raw CDC levels file ({e.__class__.__name__}: {e})")
    if not newest:
        raise Refused(f"{path}: no week_end values")
    return newest


# ---------- the checks ----------
def drop_problem(label, old, new):
    if old and new < old * (1 - MAX_DROP):
        return f"{label} fell from {old} to {new} ({(1 - new / old) * 100:.0f}% drop; limit {MAX_DROP * 100:.0f}%)"
    return None


def find_problems(old, new, raw_newest):
    """List of reasons to refuse. Empty list = safe to publish. `old` may be None (nothing published yet)."""
    problems = []
    if raw_newest != new["asOf"]:
        problems.append(f"asOf {new['asOf']} is not the newest week_end in the raw CDC file ({raw_newest})")
    if new["missing_from_state_files"]:
        problems.append(f"{len(new['missing_from_state_files'])} counties in counties.json have no series in a state file (e.g. {new['missing_from_state_files'][:5]})")
    if old is None:
        return problems
    if new["asOf"] < old["asOf"] or new["newestWeekStart"] < old["newestWeekStart"]:
        problems.append(f"the newest CDC week went backwards (published {old['asOf']}, new {new['asOf']})")
    for label in ("county_series", "county_series_rows", "state_series_rows"):
        problems.append(drop_problem(label, old[label], new[label]))
    for ds, old_rows in old["raw_rows"].items():
        problems.append(drop_problem(f"raw rows of {ds}", old_rows, new["raw_rows"].get(ds, 0)))
    for st, old_rows in old["rows_by_state"].items():     # one big state can vanish without moving the total much
        problems.append(drop_problem(f"rows for state {st}", old_rows, new["rows_by_state"].get(st, 0)))
    backwards = sorted(f for f, week in new["county_latest"].items() if f in old["county_latest"] and week < old["county_latest"][f])
    if backwards:
        problems.append(f"{len(backwards)} counties' newest week went backwards (e.g. {backwards[:5]})")
    if new["county_series_rows"] < SIZE_FLOOR * max(old["county_series_rows"], 1):
        problems.append("almost no county rows")
    return [p for p in problems if p]


def county_site_change(old, new):
    gone, added = sorted(set(old["counties_with_site"]) - set(new["counties_with_site"])), sorted(set(new["counties_with_site"]) - set(old["counties_with_site"]))
    return {"before": len(old["counties_with_site"]), "after": len(new["counties_with_site"]), "removed": gone, "added": added}


# ---------- publishing ----------
def write_note(notes_dir, name, lines):
    os.makedirs(notes_dir, exist_ok=True)
    path = os.path.join(notes_dir, f"{name}.md")
    with open(path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    return path


def swap_in(staged, published, previous_dir, label):
    """Copy the staged folder next to the published one, check the copy byte for byte, then two renames:
    old folder -> previous/ (never deleted), new copy -> published. Any failure or Ctrl-C puts the old folder back."""
    os.makedirs(previous_dir, exist_ok=True)
    parked = os.path.join(previous_dir, label)
    while os.path.exists(parked):
        parked += "-again"
    fresh = published.rstrip(os.sep) + ".new"
    if os.path.exists(fresh):
        shutil.move(fresh, parked + "-leftover-new")
    shutil.copytree(staged, fresh)
    try:
        if sha_of_dir(fresh) != sha_of_dir(staged):
            raise RuntimeError("the copy does not match the staged files")
        had_old = os.path.exists(published)
        if had_old:
            shutil.move(published, parked)
        try:
            os.rename(fresh, published)
        except BaseException:
            if had_old:
                shutil.move(parked, published)
            raise
    except BaseException:
        if os.path.exists(fresh):
            shutil.move(fresh, parked + "-failed-new")
        raise


def check_and_publish(staged, published, cache, label, raw_snapshot=None, check_only=False):
    """Returns (exit_code, text). Never leaves the published folder half-changed."""
    notes_dir = os.path.join(cache, "refresh-notes")
    warnings = []
    try:
        new = levels_facts(staged)
        old = None
        if os.path.isdir(published):
            try:
                old = levels_facts(published)
            except Refused as e:                     # a broken published folder must not block a good replacement
                warnings.append(f"published folder was unreadable and is replaced ({e})")
        if raw_snapshot is None:
            raise Refused("no raw snapshot given, so asOf cannot be checked against the raw CDC file")
        problems = find_problems(old, new, newest_week_end_in_raw(raw_snapshot))
    except Refused as e:
        problems, old, new = [str(e)], None, None
    if problems:
        path = write_note(notes_dir, f"REFUSED-{label}", [f"# Refresh refused — {label}", "", "The published level files were NOT changed.", ""] + [f"- {p}" for p in problems])
        return EXIT_REFUSED, "REFUSED, old files kept:\n  - " + "\n  - ".join(problems) + f"\nnote: {path}"
    change = county_site_change(old, new) if old else None
    lines = warnings + [f"as of {new['asOf']} (was {old['asOf'] if old else 'nothing'})", f"snapshot {new['snapshot']}"]
    if change and (change["removed"] or change["added"]):
        lines.append(f"counties with a site: {change['before']} -> {change['after']}; removed {change['removed']}; added {change['added']} (CDC added or dropped wastewater sites)")
        write_note(notes_dir, f"COUNTY-SITES-{label}", [f"# Counties with a wastewater site changed — {label}", "", lines[-1]])
    else:
        lines.append(f"counties with a site: {len(new['counties_with_site'])} (unchanged)")
    if check_only:
        return EXIT_OK, "CHECK ONLY (nothing published): " + "; ".join(lines)
    swap_in(staged, published, os.path.join(cache, "previous"), label)
    return EXIT_OK, "published: " + "; ".join(lines)


# ---------- probe, pull, build ----------
def snapshots_on_disk(raw):
    base = os.path.join(raw, "snapshots")
    names = sorted(n for n in os.listdir(base) if os.path.isfile(os.path.join(base, n, "MANIFEST.json"))) if os.path.isdir(base) else []
    return names


def remote_newest(ds):
    field = DATE_FIELDS[ds]
    url = f"https://data.cdc.gov/resource/{ds}.json?" + urllib.parse.urlencode({"$select": f"max({field}) as newest"})
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=PROBE_TIMEOUT_S) as r:
        rows = json.load(r)
    return (rows[0].get("newest") or "")[:10] if rows else ""


def something_new(raw, latest):
    """True when CDC has a newer date in any dataset than the newest snapshot on disk (or there is no snapshot)."""
    if latest is None:
        return True
    have = read_json(os.path.join(raw, "snapshots", latest, "MANIFEST.json"))["datasets"]
    return any(remote_newest(ds) > have.get(ds, {}).get("newest_date", "") for ds in DATE_FIELDS)


def new_snapshot_name(have):
    """Today's date, or today's date with -2, -3 ... when today already has a pull (old pulls are never overwritten)."""
    today = dt.date.today().isoformat()
    name, n = today, 2
    while name in have:
        name, n = f"{today}-{n}", n + 1
    return name


def published_snapshot(published):
    """The snapshot the published files were built from, or None when they can't be read."""
    try:
        return read_json(os.path.join(published, "meta.json")).get("snapshot")
    except (Refused, OSError, ValueError):
        return None


def run_py(script, *args):
    subprocess.run([sys.executable, "-I", script, *args], check=True)


def build_staged(pipeline, data, raw, snapshot, work):
    """The run_all.sh steps, writing only into `work`. Returns the staged levels folder."""
    snapdir = os.path.join(raw, "snapshots", snapshot)
    tables, backtest = os.path.join(work, "tables"), os.path.join(work, "backtest")
    validation, findings = os.path.join(work, "validation.json"), os.path.join(work, "findings.json")
    pack, fixtures = os.path.join(data, "research-pack"), os.path.join(os.path.dirname(data), "spec", "fixtures", "virus-levels.json")
    os.makedirs(work, exist_ok=True)
    run_py(os.path.join(pipeline, "build_tables.py"), snapdir, tables)
    run_py(os.path.join(pipeline, "backtest.py"), snapdir, backtest)
    run_py(os.path.join(pipeline, "validate_snapshot.py"), snapdir, tables, validation, pack, fixtures)
    run_py(os.path.join(pipeline, "make_findings.py"), os.path.join(backtest, "scripts"), validation, pack, findings)
    staged_root = os.path.join(work, "staged")
    spec = importlib.util.spec_from_file_location("export_public", os.path.join(pipeline, "export_public.py"))
    sys.path.insert(0, pipeline)
    export_public = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(export_public)
    manifest = read_json(os.path.join(snapdir, "MANIFEST.json"))
    pulled = dt.datetime.fromisoformat(manifest["pulled_at"])          # fixed clock = same snapshot, same bytes
    export_public.export(tables, snapdir, staged_root, read_json(findings), now=pulled)
    return os.path.join(staged_root, "levels")


def freeze(published, frozen, cache):
    if not os.path.isdir(published):
        raise SystemExit(f"{published} not found")
    if os.path.exists(frozen):
        old_dir = os.path.join(cache, "previous-frozen")        # moved out of the repo, never deleted
        os.makedirs(old_dir, exist_ok=True)
        shutil.move(frozen, os.path.join(old_dir, f"snapshot-{dt.datetime.now():%Y%m%d%H%M%S}"))
    shutil.copytree(published, frozen)
    meta = read_json(os.path.join(frozen, "meta.json"))
    print(f"frozen copy of the {meta['asOf']} week at {frozen} (LD_DATA=snapshot serves it)")


def main(argv):
    ap = argparse.ArgumentParser(description="Low Days weekly data refresh")
    ap.add_argument("--snapshot")
    ap.add_argument("--offline", action="store_true")
    ap.add_argument("--check-only", action="store_true")
    ap.add_argument("--freeze", action="store_true")
    ap.add_argument("--published", default=os.path.join(REPO, "public-data", "levels"))
    ap.add_argument("--staged", help="check + publish this already-built levels folder (skips pull/build; used by tests)")
    ap.add_argument("--raw-snapshot", help="raw snapshot folder to check asOf against (with --staged)")
    ap.add_argument("--cache", default=os.environ.get("LD_REFRESH_CACHE", os.path.join(HOME_DATA, "refresh-cache")))
    ap.add_argument("--data-root", default=os.environ.get("LD_DATA_ROOT", HOME_DATA))
    a = ap.parse_args(argv)

    if a.freeze:
        freeze(a.published, os.path.join(REPO, "public-data", "snapshot", "levels"), a.cache)
        return EXIT_OK
    os.makedirs(a.cache, exist_ok=True)
    lock = os.path.join(a.cache, "refresh.lock")
    try:
        os.close(os.open(lock, os.O_CREAT | os.O_EXCL | os.O_WRONLY))
    except FileExistsError:
        print(f"another refresh is running (or died): look at {lock}; if no refresh runs, move that file away and retry", file=sys.stderr)
        return EXIT_ERROR
    try:
        return run_refresh(a)
    finally:
        released = os.path.join(a.cache, "locks-released")      # moved, never deleted
        os.makedirs(released, exist_ok=True)
        os.replace(lock, os.path.join(released, f"refresh.lock-{dt.datetime.now():%Y%m%d-%H%M%S-%f}"))


def run_refresh(a):
    if a.staged:
        code, text = check_and_publish(a.staged, a.published, a.cache, "manual", a.raw_snapshot, a.check_only)
        print(text)
        return code
    raw, data = os.path.join(a.data_root, "raw"), os.path.join(a.data_root, "data")
    pipeline = os.path.join(data, "pipeline")
    have = snapshots_on_disk(raw)
    latest = have[-1] if have else None
    name = a.snapshot or new_snapshot_name(have)
    try:
        if not a.snapshot and not a.offline:                # always ask CDC, even when today already has a pull
            if not something_new(raw, latest):
                published = published_snapshot(a.published)
                if published and published >= latest:        # snapshot names are dates
                    print(f"up to date: CDC has nothing newer than snapshot {latest}")
                    return EXIT_OK
                if os.path.exists(os.path.join(a.cache, "refresh-notes", f"REFUSED-{latest}.md")):
                    # CDC may have been half-way through its own update during that pull, so building from it again would only fail again.
                    print(f"snapshot {latest} was refused last time: downloading a fresh copy as {name}")
                else:
                    # An earlier --check-only or undone run left a newer pull on disk that was never published.
                    print(f"CDC has nothing newer than snapshot {latest}, but the published files are from {published or 'an unreadable folder'}: rebuilding from {latest}")
                    name = latest
        if a.offline and not a.snapshot:
            if latest is None:
                raise SystemExit("--offline and no snapshot on disk")
            name = latest
        if name not in have:
            if a.offline:
                raise SystemExit("--offline and no such snapshot on disk")
            run_py(os.path.join(pipeline, "pull_snapshot.py"), name, raw)
        work = os.path.join(a.cache, "refresh", name, f"run-{dt.datetime.now():%Y%m%d-%H%M%S}")    # fresh folder: nothing left over from an older run
        staged = build_staged(pipeline, data, raw, name, work)
        code, text = check_and_publish(staged, a.published, a.cache, name, os.path.join(raw, "snapshots", name), a.check_only)
    except (subprocess.CalledProcessError, OSError, ValueError) as e:
        print(f"ERROR, published files untouched or restored: {e}", file=sys.stderr)
        return EXIT_ERROR
    print(text)
    return code


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
