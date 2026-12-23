# Weekly data refresh (Fridays, after CDC updates about 11 AM Pacific)

One command does all of it: ask CDC, pull if there is a newer week, rebuild, run the data tests, print what changed.

```
bash scripts/refresh-cdc.sh              # exit 0 fine, 1 an error (read the last lines), 2 the new data was refused (old files stay)
bash scripts/refresh-cdc.sh --check-only # build and check only, change nothing in the repo
bash scripts/refresh-cdc.sh --offline    # no network: rebuild from the newest snapshot on disk
```

It never commits. It changes `public-data/levels`. The study files (`public-data/research`) are frozen at the Dec 18 2026 pull on
purpose, because the paper and the pages quote them, so `numbers.json` is rebuilt and should come out the same.

Exit 1 covers a failed test or build, CDC not answering, another refresh still running, a wrong option, or no `node_modules`.
If a pull is on disk but was never published (after `--check-only` or an undo), the next run rebuilds from it. If that pull was
refused, the next run downloads a fresh copy instead. Every run asks CDC; a second pull on the same day is named `<date>-2`.
If `public-data/levels` is missing or broken, the same command replaces it (or use `git checkout -- public-data/levels`).
The browser tests in live mode need `LD_TODAY` = the new `asOf` + 6 days; the commands in the test configs say Dec 18 2026.

The first step on its own:

```
python3 -I scripts/refresh-data.py              # probe CDC, pull only if something is new, rebuild, check, publish
python3 -I scripts/refresh-data.py --check-only # build and check in the cache, publish nothing
python3 -I scripts/refresh-data.py --offline    # no network: rebuild from the newest snapshot on disk
python3 -I scripts/refresh-data.py --freeze     # copy public-data/levels -> public-data/snapshot/levels
```

- Calls the data lane's pipeline (`~/Hackathons/_data/codethecure/data/pipeline`, override with `CT_DATA_ROOT`; for `refresh-data.py` on its own, `LD_DATA_ROOT`). Raw CDC files and
  every staged build live in `~/Hackathons/_data/codethecure/refresh-cache` (override `LD_REFRESH_CACHE`), never in git.
- Probe = one tiny "newest date" call per CDC dataset, with a User-Agent. The full pull is this season only (since 2025-10-01).
- **Refuses** (exit 2, old files stay, note in `refresh-cache/refresh-notes/REFUSED-*.md`) when: a series, series-row or raw-row
  count drops more than 20%; the newest CDC week goes backwards; `asOf` is not the newest `week_end` in the raw CDC levels file
  (re-read from disk); a file is missing or cut off.
- A change in "counties with a wastewater site" is allowed and written to `COUNTY-SITES-*.md` with the county codes.
- Same snapshot in = same bytes out. `generatedAt` in meta.json is the snapshot's pull time, not the clock.
- The old levels folder is moved to `refresh-cache/previous/`, never deleted.
- `LD_DATA=snapshot` serves the frozen copy (real CDC week, never changes) for the demo video. `/api/health` shows mode, asOf,
  age and how many county + virus series are fresh / a little old / can't tell today.
- After a publish: run the gate (typecheck, vitest, build, Playwright), commit `public-data/levels`, and re-freeze only if a new demo is wanted.
