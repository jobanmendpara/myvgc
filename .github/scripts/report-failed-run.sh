#!/usr/bin/env bash
# Opens a Bug in Linear (team DEV, project MyVGC) for a failed workflow run, or comments on the one
# already open (DEV-379). Run by .github/workflows/report-failure.yml; tested by
# scripts/report-failed-run.test.ts with a stub `curl`.
#
# Each workflow has one fixed title, "<workflow> workflow failed". When an open Bug in DEV has that
# title, the run is added to it as a comment; otherwise a new Bug is created. Linear's answer is
# checked for GraphQL errors as well as HTTP ones, so this exits 1 when Linear refuses or can't be
# reached, and the reporter's run goes red.
#
# Reads from the environment:
#   LINEAR_API_KEY  a personal API key (Read, Create issues, Create comments; team DEV)
#   WORKFLOW        the failed workflow's name, such as "Release"
#   RUN_URL         the failed run's page
#   REPO            owner/name, for the commit link
#   SHA             the failed run's commit
#   TAG             the release tag, if any
#   TEST_RUN        "true" when started by hand to try the reporter
# Prints the Bug's URL.
set -euo pipefail

: "${LINEAR_API_KEY:?LINEAR_API_KEY is not set}"
: "${WORKFLOW:?}" "${RUN_URL:?}" "${REPO:?}" "${SHA:?}"

source "$(dirname "${BASH_SOURCE[0]}")/linear.sh"
# Not secret: Linear's ID for the label Bug.
BUG_LABEL_ID=4c48d465-0e50-4727-8a7e-19e6736def26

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
id=$(jq -r '.data.issues.nodes[0].id // empty' <<<"$found")

if [[ -n $id ]]; then
  comment_on_issue "$id" "$WORKFLOW failed again.

$details"
  jq -r '.data.issues.nodes[0].url' <<<"$found"
else
  create_issue "$title" "$WORKFLOW failed.

$details" "$BUG_LABEL_ID" Bug
fi
