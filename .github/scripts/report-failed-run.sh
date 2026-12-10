#!/usr/bin/env bash
# Opens a Bug in GitHub Issues for a failed workflow run, or comments on the one already open
# (DEV-379, moved from Linear by DEV-405). Run by .github/workflows/report-failure.yml; tested by
# scripts/report-failed-run.test.ts with a stub `gh`.
#
# Each workflow has one fixed title, "<workflow> workflow failed". When an open issue labelled Bug
# has exactly that title, the run is added to it as a comment; otherwise a new Bug is created. This
# exits 1 when gh fails, and the reporter's run goes red.
#
# Reads from the environment:
#   GH_TOKEN        the workflow's GITHUB_TOKEN, with `issues: write`
#   WORKFLOW        the failed workflow's name, such as "Release"
#   RUN_URL         the failed run's page
#   REPO            owner/name, for the issue and the commit link
#   SHA             the failed run's commit
#   TAG             the release tag, if any
#   TEST_RUN        "true" when started by hand to try the reporter
# Prints the Bug's URL.
set -euo pipefail

: "${GH_TOKEN:?GH_TOKEN is not set}"
: "${WORKFLOW:?}" "${RUN_URL:?}" "${REPO:?}" "${SHA:?}"

source "$(dirname "${BASH_SOURCE[0]}")/issues.sh"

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

found=$(find_open_issue "$title" Bug)

if [[ -n $found ]]; then
  comment_on_issue "$(jq -r '.number' <<<"$found")" "$WORKFLOW failed again.

$details"
  jq -r '.url' <<<"$found"
else
  create_issue "$title" "$WORKFLOW failed.

$details" Bug
fi
