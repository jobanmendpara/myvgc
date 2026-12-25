#!/usr/bin/env bash
# Opens a Bug in Orbit for a failed workflow run, or comments on the one already open (DEV-379,
# ADR 48). Run by .github/workflows/report-failure.yml; tested by scripts/report-failed-run.test.ts
# with a stub Orbit.
#
# Each workflow has one fixed title, "<workflow> workflow failed". When an open task has exactly
# that title, the run is added to it as a comment; otherwise a new one is created, labelled Bug and
# assigned to ORBIT_ASSIGNEE_ID, so Orbit tells that person (MYVGC-642). If that create fails, it is created unassigned instead.
# This exits 1 when Orbit fails, and the reporter's run goes red.
#
# Reads from the environment:
#   ORBIT_URL, ORBIT_TOKEN   see orbit.sh
#   WORKFLOW        the failed workflow's name, such as "Release"
#   RUN_URL         the failed run's page
#   REPO            owner/name, for the commit link
#   SHA             the failed run's commit
#   TAG             the release tag, if any
#   TEST_RUN        "true" when started by hand to try the reporter
#   ORBIT_ASSIGNEE_ID  the maintainer's Orbit user id, if set
# Prints the Bug's identifier, such as MYVGC-12.
set -euo pipefail

: "${WORKFLOW:?}" "${RUN_URL:?}" "${REPO:?}" "${SHA:?}"

source "$(dirname "${BASH_SOURCE[0]}")/orbit.sh"
orbit_connect

title="$WORKFLOW workflow failed"
tag=none
if [[ -n ${TAG:-} ]]; then tag="\`$TAG\`"; fi
details="- Run: $RUN_URL
- Tag: $tag
- Commit: [\`${SHA:0:7}\`](https://github.com/$REPO/commit/$SHA)"
if [[ ${TEST_RUN:-} == true ]]; then
  details="$details

This is a test of the reporter, started by hand, not a real failure."
fi

found=$(find_open_task "$title")

if [[ -n $found ]]; then
  task=$(jq -r '.identifier' <<<"$found")
  comment_on_task "$task" "$WORKFLOW failed again.

$details"
  echo "$task"
else
  description="$WORKFLOW failed.

$details"
  assignee=${ORBIT_ASSIGNEE_ID:-}
  if ! create_task "$title" "$description" Bug "$assignee"; then
    # A wrong or stale id mustn't cost the Bug itself, so try once more without it.
    [[ -n $assignee ]] || exit 1
    echo "::warning::Couldn't create the Bug assigned to ORBIT_ASSIGNEE_ID; creating it unassigned." >&2
    create_task "$title" "$description" Bug
  fi
fi
