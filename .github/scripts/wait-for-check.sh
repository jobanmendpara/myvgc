#!/usr/bin/env bash
# Waits until CI's `check` job has finished on a commit, and succeeds only when it passed. Run by
# .github/workflows/auto-release.yml before it tags, so a merge whose commit on `main` fails
# `check` isn't tagged, released or deployed (ADR 34, ADR 43). Tested by scripts/wait-for-check.test.ts
# with a stub `gh`.
#
# `check` starts a few seconds after the push, so a check that isn't there yet counts as pending.
# A failed `gh` call is retried like a pending check, until the timeout.
#
# Reads from the environment:
#   GH_TOKEN         a token with `checks: read`
#   REPO             owner/name
#   SHA              the commit to wait for
#   CHECK            the check run's name (default `check`)
#   POLL_SECONDS     seconds between looks (default 20)
#   TIMEOUT_SECONDS  seconds to wait in all (default 1500)
# Exits 0 when `check` passed, 1 when it didn't, and 2 when it hadn't finished in time.
set -uo pipefail

: "${GH_TOKEN:?GH_TOKEN is not set}"
: "${REPO:?}" "${SHA:?}"
check=${CHECK:-check}
poll=${POLL_SECONDS:-20}
timeout=${TIMEOUT_SECONDS:-1500}

# Prints "missing" or "<status> <conclusion>" for the newest run of the check.
state_of_check() {
  gh api "repos/$REPO/commits/$SHA/check-runs?check_name=$check&per_page=100" --jq '
    .check_runs | sort_by(.id) | last
    | if . == null then "missing" else "\(.status) \(.conclusion // "")" end'
}

waited=0
while true; do
  if state=$(state_of_check); then
    case $state in
      'completed success')
        echo "'$check' passed on $SHA."
        exit 0
        ;;
      completed*)
        echo "::error::'$check' finished with '${state#completed }' on $SHA, so it isn't released."
        exit 1
        ;;
      *) echo "'$check' on $SHA: $state." ;;
    esac
  else
    echo "gh failed; trying again."
  fi
  if ((waited >= timeout)); then
    echo "::error::'$check' hadn't finished on $SHA after ${timeout}s."
    exit 2
  fi
  sleep "$poll"
  waited=$((waited + poll))
done
