#!/bin/bash
# run-job.sh mini-lab | night | daily: the one entry of the three launchd jobs (DESIGN-v3 §11; install.sh writes them).
#
#   00:20         run-job.sh mini-lab   origin/main    run.mjs --mini-lab   (the mini's lab; nothing on his devices)
#   01:15..04:45  run-job.sh night      labApproved    run.mjs --night      (a device round: every rule of lib/night.mjs)
#   06:05         run-job.sh daily      origin/main    run.mjs              (the page; nothing on a machine)
#
# The agents run the copy install.sh --load made of it (<data>/bin/run-job.sh, from origin/main at install), never the
# clone's own file: no checkout rewrites the script that picks the night's commit, and a change to it on main reaches
# the jobs only when he runs install.sh again. It runs only from the jobs' own clone (~/git/orbiflow-jerk-daily, which
# install.sh makes and marks with `git config jerkdaily.jobs true`), never from a session's checkout, and it never pulls:
#   1. the repository: JD_REPO (the agents set it to the jobs' clone), else the root of the checkout this file is in;
#   2. <data>/STOP exists -> log, exit 0 (touch it to stop every job until it is removed);
#   3. the clone is the jobs' clone and is clean (git status --porcelain, untracked files included) -> else log, exit 0;
#      nothing cleans it: something unexpected wrote there;
#   4. the data root's run.lock, taken before anything changes in the clone: held by a live run (the mini lab past
#      01:15, a round that ran long) -> log, exit 0, nothing checked out; else it is written with this script's pid,
#      which node keeps through exec, so run.mjs takes it over;
#   5. git fetch -q origin; when it fails, the run goes on with the last fetched origin/main, whose sha it logs;
#   6. the checkout, detached: `night` the commit he approved (labApproved, read from the private file with node; none,
#      or a checkout that fails -> "no approved lab commit: no device round", exit 0); `mini-lab` and `daily`
#      origin/main;
#   7. exec node <repo>/tools/jerk-daily/run.mjs [--mini-lab | --night] --data <data>; `daily` names his last whole day
#      (--date: the day that ended at 03:00 Pacific, so a late run after a sleeping morning still makes Friday's page).
# Its checkout rewrites this very file, and bash reads a script while it runs it: so the whole body is the function
# main, and the last line calls it and exits on the same line (bash has read that line whole before main runs).
# A refusal exits 0 (a job that did nothing on purpose); a broken setup (no node, an unknown mode) exits 1 or 2.
#
# Overrides, for the tests and another machine: JD_REPO (the agents set it), JD_NODE (default /usr/local/bin/node),
# JD_DATA (default ~/drive.unsynced/artifacts/orbiflow-jerk-daily), JD_PRIVATE (default ~/.config/jerk-daily.json).

main() {
  local mode="${1:-}" flag
  case "$mode" in
    mini-lab) flag="--mini-lab" ;;
    night) flag="--night" ;;
    daily) flag="" ;;
    *) printf 'run-job.sh: the mode is mini-lab, night or daily, not "%s"\n' "$mode" >&2; exit 2 ;;
  esac
  local here repo data private node logfile
  here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)" || exit 1
  if [ -n "${JD_REPO:-}" ]; then
    repo="$(cd "$JD_REPO" 2>/dev/null && pwd -P)" || { printf 'run-job.sh: JD_REPO %s is not a folder\n' "$JD_REPO" >&2; exit 1; }
  else
    repo="$(cd "$here/../../.." && pwd -P)" || exit 1
  fi
  data="${JD_DATA:-$HOME/drive.unsynced/artifacts/orbiflow-jerk-daily}"
  private="${JD_PRIVATE:-$HOME/.config/jerk-daily.json}"
  node="${JD_NODE:-/usr/local/bin/node}"
  mkdir -p "$data" || exit 1
  logfile="$data/run.log"
  RJ_LOCK="$data/run.lock"
  export GIT_TERMINAL_PROMPT=0

  tilde() {
    case "$1" in
      "$HOME"/*) printf '~%s' "${1#"$HOME"}" ;;
      *) printf '%s' "$1" ;;
    esac
  }
  say() {
    local line
    line="$(date '+%Y-%m-%d %H:%M') job $mode: $*"
    printf '%s\n' "$line" >> "$logfile"
    if [ -t 1 ]; then printf '%s\n' "$line"; fi
  }

  # 2. the stop file
  if [ -e "$data/STOP" ]; then
    say "stopped by the STOP file ($(tilde "$data/STOP")): nothing runs until it is removed"
    exit 0
  fi

  # 3. the jobs' own clone, clean
  local top gitdir common marker st
  top="$(git -C "$repo" rev-parse --show-toplevel 2>/dev/null)"
  if [ -z "$top" ] || [ "$(cd "$top" && pwd -P)" != "$repo" ]; then
    say "not run: $(tilde "$repo") is not the root of a git checkout"
    exit 0
  fi
  gitdir="$(cd "$repo" && cd "$(git rev-parse --git-dir)" && pwd -P)"
  common="$(cd "$repo" && cd "$(git rev-parse --git-common-dir)" && pwd -P)"
  marker="$(git -C "$repo" config --get jerkdaily.jobs 2>/dev/null)"
  if [ "$marker" != "true" ] || [ "$gitdir" != "$common" ]; then
    say "not run: $(tilde "$repo") is not the jobs' clone (install.sh makes it and marks it): a session's checkout never runs the jobs"
    exit 0
  fi
  if ! st="$(git -C "$repo" status --porcelain --untracked-files=all 2>&1)"; then
    say "the jobs' clone could not be read (git status: ${st%%$'\n'*}): not run"
    exit 0
  fi
  if [ -n "$st" ]; then
    say "the jobs' clone has changes: not run ($(printf '%s\n' "$st" | wc -l | tr -d ' ') paths, the first: $(printf '%s\n' "$st" | head -1 | cut -c4-))"
    exit 0
  fi

  # 4. the lock, before anything changes in the clone
  local attempt held
  for attempt in 1 2; do
    if ( set -C; printf '{"pid": %d, "startedAt": "%s", "by": "run-job.sh %s"}\n' "$$" "$(date -u '+%Y-%m-%dT%H:%M:%SZ')" "$mode" > "$RJ_LOCK" ) 2>/dev/null; then
      break
    fi
    held="$(sed -n 's/.*"pid":[[:space:]]*\([0-9][0-9]*\).*/\1/p' "$RJ_LOCK" 2>/dev/null | head -1)"
    if [ -n "$held" ] && [ "$held" != "$$" ] && kill -0 "$held" 2>/dev/null; then
      say "the previous run still holds the lock: not run (nothing fetched or checked out)"
      exit 0
    fi
    rm -f -- "$RJ_LOCK"
    if [ "$attempt" = 2 ]; then
      say "the lock could not be taken: not run"
      exit 0
    fi
  done
  trap 'rm -f -- "$RJ_LOCK"' EXIT

  # 5. the fetch (never a pull)
  local err main
  if ! err="$(git -C "$repo" -c http.lowSpeedLimit=1000 -c http.lowSpeedTime=60 fetch -q origin 2>&1)"; then
    main="$(git -C "$repo" rev-parse --verify -q 'origin/main^{commit}')"
    say "the fetch failed (${err%%$'\n'*}): going on with the last fetched origin/main ${main:-(none)}"
  fi
  main="$(git -C "$repo" rev-parse --verify -q 'origin/main^{commit}')"
  if [ -z "$main" ]; then
    say "no origin/main in the jobs' clone: not run"
    exit 0
  fi
  if [ ! -x "$node" ]; then
    say "no node at $node: not run"
    exit 1
  fi

  # 6. the checkout, detached
  local sha what
  if [ "$mode" = night ]; then
    sha="$("$node" -e 'try { const j = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")); const s = j && j.labApproved; if (typeof s === "string" && /^[0-9a-f]{7,40}$/i.test(s.trim())) process.stdout.write(s.trim()); } catch {}' "$private" 2>/dev/null)"
    if [ -z "$sha" ]; then
      say "no approved lab commit: no device round (no labApproved in $(tilde "$private"))"
      exit 0
    fi
    if ! git -C "$repo" cat-file -e "$sha^{commit}" 2>/dev/null; then
      say "no approved lab commit: no device round (labApproved ${sha:0:12} is not in the jobs' clone)"
      exit 0
    fi
    if ! err="$(git -C "$repo" checkout -q --detach "$sha" 2>&1)"; then
      say "no approved lab commit: no device round (the checkout of ${sha:0:12} failed: ${err%%$'\n'*})"
      exit 0
    fi
    what="labApproved"
  else
    if ! err="$(git -C "$repo" checkout -q --detach "$main" 2>&1)"; then
      say "the checkout of origin/main ${main:0:12} failed (${err%%$'\n'*}): not run"
      exit 0
    fi
    what="origin/main"
  fi

  # 7. the run
  local run="$repo/tools/jerk-daily/run.mjs"
  if [ ! -f "$run" ]; then
    say "the commit checked out ($(git -C "$repo" rev-parse --short HEAD)) has no tools/jerk-daily/run.mjs: not run"
    exit 0
  fi
  say "runs $(git -C "$repo" rev-parse --short=12 HEAD) ($what; origin/main ${main:0:12})"
  cd "$repo" || exit 1
  if [ -n "$flag" ]; then
    exec "$node" "$run" "$flag" --data "$data"
  fi
  # his last whole day: his day runs 03:00 to 03:00 Pacific, so 27 hours back is always inside it
  local day
  day="$(TZ=America/Los_Angeles date -v-27H '+%Y-%m-%d' 2>/dev/null)"
  case "$day" in
    [0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]) exec "$node" "$run" --date "$day" --data "$data" ;;
  esac
  exec "$node" "$run" --data "$data"
}

main "$@"; exit $?
