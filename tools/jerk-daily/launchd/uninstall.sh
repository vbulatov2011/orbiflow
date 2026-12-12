#!/bin/bash
# uninstall.sh: takes the dashboard's three launchd agents out (DESIGN-v3 §11): for each *.plist.in beside this file,
# `launchctl bootout gui/<uid>/<label>`, then its ~/Library/LaunchAgents/<label>.plist is removed, and so is what
# install.sh staged and installed in the data root (<data>/launchd/<label>.plist, <data>/launchd/run-job.sh and
# <data>/bin/run-job.sh). The jobs' clone (~/git/orbiflow-jerk-daily) and the rest of the data root are left in place.
#
#   bash ~/git/orbiflow-jerk-daily/tools/jerk-daily/launchd/uninstall.sh
#
# Overrides, for the tests: JD_AGENTS_DIR, JD_DATA, JD_LAUNCHCTL.

main() {
  local here agents data launchctl uid tpl label f
  here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)" || exit 1
  agents="${JD_AGENTS_DIR:-$HOME/Library/LaunchAgents}"
  data="${JD_DATA:-$HOME/drive.unsynced/artifacts/orbiflow-jerk-daily}"
  launchctl="${JD_LAUNCHCTL:-launchctl}"
  uid="$(id -u)"
  for tpl in "$here"/*.plist.in; do
    [ -e "$tpl" ] || continue
    label="$(basename "$tpl" .plist.in)"
    if "$launchctl" bootout "gui/$uid/$label" >/dev/null 2>&1; then
      printf 'booted out %s\n' "$label"
    else
      printf '%s was not loaded\n' "$label"
    fi
    if [ -e "${agents:?}/$label.plist" ]; then
      rm -f -- "${agents:?}/$label.plist" && printf 'removed %s\n' "$agents/$label.plist"
    fi
    if [ -e "${data:?}/launchd/$label.plist" ]; then
      rm -f -- "${data:?}/launchd/$label.plist" && printf 'removed %s\n' "$data/launchd/$label.plist"
    fi
  done
  for f in "${data:?}/launchd/run-job.sh" "${data:?}/bin/run-job.sh"; do
    if [ -e "$f" ]; then
      rm -f -- "$f" && printf 'removed %s\n' "$f"
    fi
  done
  printf "the jobs' clone and the data root are left in place\n"
  exit 0
}

main "$@"; exit $?
