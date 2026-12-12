#!/bin/bash
# install.sh [--load]: the jobs' own clone and the three launchd agents of the dashboard (DESIGN-v3 §11). On the Intel,
# once, from any checkout of orbiflow:
#
#   bash tools/jerk-daily/launchd/install.sh          # the clone, the data root, and the agents rendered into
#                                                    # <data>/launchd/, a folder launchd never reads: nothing installed
#   bash tools/jerk-daily/launchd/install.sh --load   # the same, then installed and loaded (step 6)
#
#   1. the jobs' clone: ~/git/orbiflow-jerk-daily, cloned from https://github.com/yaroslavvb/orbiflow.git when the folder
#      is missing; a folder that is anything but a clean clone of that remote (its root, origin that URL, not a linked
#      worktree, nothing changed) stops the install. It is marked `git config jerkdaily.jobs true`: run-job.sh runs
#      from no other checkout. Nothing is ever committed there, and run-job.sh never pulls.
#   2. origin/main must hold tools/jerk-daily/launchd/run-job.sh (the jobs run what main holds).
#   3. the data root, ~/drive.unsynced/artifacts/orbiflow-jerk-daily.
#   4. run-job.sh as origin/main holds it, staged as <data>/launchd/run-job.sh (and read by `bash -n`).
#   5. each *.plist.in beside this file, rendered (@HOME@, @REPO@, @NODE@, @DATA@) into <data>/launchd/<label>.plist,
#      then `plutil -lint`. launchd never reads that folder, so nothing runs at the next login or reboot.
#   6. only with --load: the staged run-job.sh copied to <data>/bin/run-job.sh, which the agents run (no checkout writes
#      there: a change to run-job.sh on main reaches the jobs only when install.sh runs again); each plist copied to
#      ~/Library/LaunchAgents/<label>.plist; `launchctl bootout gui/<uid>/<label>` (when loaded), then
#      `launchctl bootstrap gui/<uid> <plist>`.
# No device is touched, and no job runs at install (RunAtLoad false). uninstall.sh takes the agents out.
#
# Overrides, for the tests: JD_REMOTE, JD_CLONE (refused unless the folder is named orbiflow-jerk-daily, or JD_TEST=1),
# JD_DATA, JD_AGENTS_DIR, JD_NODE, JD_LAUNCHCTL, JD_PLUTIL, JD_TEST.

main() {
  local load=0 a
  for a in "$@"; do
    case "$a" in
      --load) load=1 ;;
      -h|--help) sed -n '2,25p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; exit 0 ;;
      *) printf 'install.sh: unknown argument %s (only --load)\n' "$a" >&2; exit 2 ;;
    esac
  done
  local here remote clone data agents node launchctl plutil uid stage
  here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)" || exit 1
  remote="${JD_REMOTE:-https://github.com/yaroslavvb/orbiflow.git}"
  clone="${JD_CLONE:-$HOME/git/orbiflow-jerk-daily}"
  data="${JD_DATA:-$HOME/drive.unsynced/artifacts/orbiflow-jerk-daily}"
  agents="${JD_AGENTS_DIR:-$HOME/Library/LaunchAgents}"
  node="${JD_NODE:-/usr/local/bin/node}"
  launchctl="${JD_LAUNCHCTL:-launchctl}"
  plutil="${JD_PLUTIL:-plutil}"
  uid="$(id -u)"
  export GIT_TERMINAL_PROMPT=0

  fail() { printf 'install.sh: %s\n' "$*" >&2; exit 1; }

  # JD_CLONE marks the folder it names as the jobs' clone, and every job then detaches its HEAD: only a folder named
  # as the jobs' clone is, unless a test says so (another session's clean checkout must never become it)
  if [ -n "${JD_CLONE:-}" ] && [ "$(basename "$clone")" != "orbiflow-jerk-daily" ] && [ "${JD_TEST:-}" != 1 ]; then
    fail "refused: JD_CLONE names $clone; the jobs' clone is a folder named orbiflow-jerk-daily (JD_TEST=1 is for the tests)"
  fi

  # node, 20 or later (orbiflow's engines)
  local major
  [ -x "$node" ] || fail "no node at $node (JD_NODE names another)"
  major="$("$node" -p 'process.versions.node.split(".")[0]' 2>/dev/null)"
  case "$major" in ''|*[!0-9]*) fail "$node did not say its version" ;; esac
  [ "$major" -ge 20 ] || fail "$node is node $major: 20 or later is needed"

  # every value that goes into a plist: no character XML or sed would read
  local v
  for v in "$HOME" "$clone" "$node" "$data"; do
    case "$v" in
      *'<'*|*'>'*|*'&'*|*'"'*|*"'"*|*'|'*|*'\'*|*$'\n'*) fail "refused: a path with < > & quotes | or \\ in it: $v" ;;
      /*) ;;
      *) fail "refused: not an absolute path: $v" ;;
    esac
  done

  # 1. the jobs' clone
  if [ ! -e "$clone" ]; then
    mkdir -p "$(dirname "$clone")" || fail "could not make $(dirname "$clone")"
    git clone -q "$remote" "$clone" || fail "git clone $remote $clone failed"
    printf 'cloned %s into %s\n' "$remote" "$clone"
  fi
  [ -d "$clone" ] || fail "$clone is there and is not a folder: not touched"
  local real top url gitdir common st
  real="$(cd "$clone" && pwd -P)"
  top="$(git -C "$clone" rev-parse --show-toplevel 2>/dev/null)"
  [ -n "$top" ] && [ "$(cd "$top" && pwd -P)" = "$real" ] || fail "$clone is not the root of a git clone: not touched"
  url="$(git -C "$clone" remote get-url origin 2>/dev/null)"
  [ "$url" = "$remote" ] || fail "$clone is a clone of ${url:-nothing}, not of $remote: not touched"
  gitdir="$(cd "$clone" && cd "$(git rev-parse --git-dir)" && pwd -P)"
  common="$(cd "$clone" && cd "$(git rev-parse --git-common-dir)" && pwd -P)"
  [ "$gitdir" = "$common" ] || fail "$clone is a linked worktree, not a clone of its own: not touched"
  st="$(git -C "$clone" status --porcelain --untracked-files=all 2>&1)" || fail "git status failed in $clone"
  [ -z "$st" ] || fail "$clone has changes (git status --porcelain is not empty): not touched"
  git -C "$clone" config jerkdaily.jobs true || fail "could not mark $clone as the jobs' clone"

  # 2. main holds the jobs
  git -C "$clone" -c http.lowSpeedLimit=1000 -c http.lowSpeedTime=60 fetch -q origin \
    || printf 'install.sh: the fetch failed; origin/main as last fetched is read\n' >&2
  git -C "$clone" cat-file -e 'origin/main:tools/jerk-daily/launchd/run-job.sh' 2>/dev/null \
    || fail "origin/main has no tools/jerk-daily/launchd/run-job.sh yet: the jobs would have nothing to run (no plist written)"

  # 3. the data root, and the folder the agents are rendered into (launchd never reads it)
  stage="$data/launchd"
  mkdir -p "$data" "$stage" || fail "could not make $data or $stage"

  # 4. run-job.sh as origin/main holds it
  local main_sha job tmp
  main_sha="$(git -C "$clone" rev-parse --short=12 'origin/main^{commit}')"
  job="$stage/run-job.sh"
  tmp="$job.tmp.$$"
  git -C "$clone" show 'origin/main:tools/jerk-daily/launchd/run-job.sh' > "$tmp" \
    || { rm -f -- "$tmp"; fail "could not read run-job.sh from origin/main"; }
  bash -n "$tmp" || { rm -f -- "$tmp"; fail "origin/main's run-job.sh ($main_sha) does not parse"; }
  mv -f -- "$tmp" "$job" || fail "could not write $job"
  printf 'staged %s (origin/main %s)\n' "$job" "$main_sha"

  # 5. the plists, rendered into the stage
  local tpl label out labels=""
  for tpl in "$here"/*.plist.in; do
    [ -e "$tpl" ] || fail "no *.plist.in beside install.sh"
    label="$(basename "$tpl" .plist.in)"
    out="$stage/$label.plist"
    tmp="$out.tmp.$$"
    sed -e "s|@HOME@|$HOME|g" -e "s|@REPO@|$real|g" -e "s|@NODE@|$node|g" -e "s|@DATA@|$data|g" "$tpl" > "$tmp" \
      || { rm -f -- "$tmp"; fail "could not write $out"; }
    if grep -q '@[A-Z][A-Z]*@' "$tmp"; then rm -f -- "$tmp"; fail "$tpl has a placeholder install.sh does not fill"; fi
    "$plutil" -lint -s "$tmp" >/dev/null || { rm -f -- "$tmp"; fail "$out does not lint"; }
    mv -f -- "$tmp" "$out" || fail "could not write $out"
    printf 'rendered %s\n' "$out"
    labels="$labels $label"
  done

  # 6. installed and loaded, only when asked
  if [ "$load" != 1 ]; then
    for label in $labels; do
      if [ -e "$agents/$label.plist" ]; then
        printf 'install.sh: %s is installed already (in %s): uninstall.sh takes it out\n' "$label" "$agents" >&2
      fi
    done
    printf 'rendered, not installed (run again with --load to install and load them): %s\n' "${labels# }"
    exit 0
  fi
  mkdir -p "$data/bin" "$agents" || fail "could not make $data/bin or $agents"
  tmp="$data/bin/run-job.sh.tmp.$$"
  cp -f -- "$job" "$tmp" && chmod 755 "$tmp" && mv -f -- "$tmp" "$data/bin/run-job.sh" \
    || { rm -f -- "$tmp"; fail "could not write $data/bin/run-job.sh"; }
  printf 'installed %s (origin/main %s)\n' "$data/bin/run-job.sh" "$main_sha"
  for label in $labels; do
    tmp="$agents/$label.plist.tmp.$$"
    cp -f -- "$stage/$label.plist" "$tmp" && mv -f -- "$tmp" "$agents/$label.plist" \
      || { rm -f -- "$tmp"; fail "could not write $agents/$label.plist"; }
    printf 'installed %s\n' "$agents/$label.plist"
    "$launchctl" bootout "gui/$uid/$label" >/dev/null 2>&1 || true
    "$launchctl" bootstrap "gui/$uid" "$agents/$label.plist" || fail "launchctl bootstrap gui/$uid $agents/$label.plist failed"
    printf 'loaded %s\n' "$label"
  done
  exit 0
}

main "$@"; exit $?
