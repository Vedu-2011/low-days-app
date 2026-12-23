#!/bin/bash
# One command for the weekly CDC refresh. Run it on Fridays after about 11 AM Pacific, when CDC updates.
#
#   bash scripts/refresh-cdc.sh                 ask CDC, pull only if there is a newer week, rebuild, test, print what changed
#   bash scripts/refresh-cdc.sh --offline       no network: rebuild from the newest CDC snapshot on disk
#   bash scripts/refresh-cdc.sh --check-only    step 1 only: build and check the new level files, change nothing in the repo
#
# 1. scripts/refresh-data.py    new CDC weeks -> public-data/levels (it refuses bad data and keeps the old files)
# 2. scripts/build-numbers.mjs  public-data/research/numbers.json, CHECKSUMS.txt and README.md
# 3. the data tests
# 4. what changed: newest week and counts, before and after
#
# The study files (county_week.csv, overlap.csv and so on) are frozen at the Dec 18 2026 snapshot on purpose, because the
# research page and paper quote them. So numbers.json should NOT change in a normal week. If it does, step 4 says so.
# It never commits. Exit codes: 0 fine, 1 error or failed test, 2 new data refused (old files kept).
set -uo pipefail
cd "$(dirname "$0")/.." || exit 1
for arg in "$@"; do
  case "$arg" in
    --offline|--check-only) ;;
    *) echo "I don't know the option '$arg'. Use --offline or --check-only." >&2; exit 1 ;;
  esac
done
# The two steps read the data folder from different variables: setting either one sets both.
data_root="${CT_DATA_ROOT:-${LD_DATA_ROOT:-}}"
if [ -n "$data_root" ]; then export CT_DATA_ROOT="$data_root" LD_DATA_ROOT="$data_root"; fi
[ -x node_modules/.bin/vitest ] || { echo "Run 'npm ci' first: the tests need node_modules." >&2; exit 1; }

facts() {
  python3 -I - public-data <<'PY'
import json, sys
load = lambda p: json.load(open(f"{sys.argv[1]}/{p}", encoding="utf-8"))
meta, numbers = load("levels/meta.json"), load("research/numbers.json")["numbers"]
print("newest CDC week ends:", meta["asOf"])
print("CDC snapshot:", meta["snapshot"])
print("counties with a site:", len(load("levels/counties.json")["counties"]))
for name, d in sorted(meta["datasets"].items()):
    print(f"raw rows {name}:", d["rows"])
print("numbers in numbers.json:", len(numbers))
PY
}

before="$(facts 2>/dev/null)" || { before=""; echo "The published files are missing or broken. Step 1 will try to replace the level files."; }
hash_numbers() { shasum -a 256 public-data/research/numbers.json | cut -d' ' -f1; }
numbers_before="$(hash_numbers)"

echo "== 1. CDC levels"
python3 -I scripts/refresh-data.py "$@"
code=$?
if [ "$code" -ne 0 ]; then
  echo "Stopped at step 1. The published files are the old ones. If CDC could not be reached, try again later." >&2
  exit "$code"
fi
case " $* " in *" --check-only "*) echo "Check only: nothing in the repo was changed, so there is nothing to test."; exit 0 ;; esac

echo "== 2. numbers.json"
node scripts/build-numbers.mjs || { echo "Stopped at step 2. Look at 'git status' before you commit anything." >&2; exit 1; }

echo "== 3. data tests"
tests_ok=yes
npx vitest run -c tests/data/vitest.config.ts &
data_pid=$!
npx vitest run tests/unit/live-data.test.ts tests/unit/levels.test.ts tests/unit/copy.test.ts || tests_ok=no
wait "$data_pid" || tests_ok=no

echo "== 4. what changed"
after="$(facts)" || exit 1
if [ -z "$before" ]; then
  echo "The old files could not be read. Now:"; echo "$after"
elif [ "$before" = "$after" ]; then
  echo "Nothing new. Still:"; echo "$after"
else
  diff <(echo "$before") <(echo "$after") | sed -n -e 's/^</was:/p' -e 's/^>/now:/p'
fi
if [ "$numbers_before" = "$(hash_numbers)" ]; then
  echo "numbers.json: same as before"
else
  echo "numbers.json CHANGED. The study is meant to be frozen, so read 'git diff public-data/research/numbers.json' first."
fi
changed="$(git status --short -- public-data)"
echo "files changed in public-data (against the last commit): $(printf '%s' "$changed" | grep -c .)"
printf '%s\n' "$changed" | sed -n '1,15p'
if [ "$tests_ok" = no ]; then
  echo "A data test FAILED, so don't commit yet. Read the failure first: the test may be wrong, not the data." >&2
  echo "To put the old files back without losing the new ones: git stash push -u -- public-data" >&2
  exit 1
fi
echo "Data tests passed. If public-data changed: npm run build, the Playwright tests, then commit public-data."
