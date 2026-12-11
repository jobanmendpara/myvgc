#!/usr/bin/env bash
# Opens a Chore in GitHub Issues listing the Sprites and Item icons out of step with Champions, or
# comments on the one already open (DEV-482, ADR 42; moved from Linear by DEV-405). Run daily by
# .github/workflows/picture-gaps.yml; tested by scripts/report-picture-gaps.test.ts with a stub
# `gh`.
#
# The issue has one fixed title. Each report ends in a "List ID", a checksum of its list, and the
# open issue gets a comment only when the list differs from the newest one it holds, so a gap that
# waits weeks for its picture doesn't add a comment a day. Exits 1 when gh fails.
#
# Reads from the environment:
#   GH_TOKEN        the workflow's GITHUB_TOKEN, with `issues: write`
#   REPORT          the list, as `pnpm --filter @myvgc/core pictures:gaps` prints it; empty when
#                   there are no gaps, and then nothing is done
#   RUN_URL         this run's page
#   REPO            owner/name, for the issue and the commit link
#   SHA             the commit checked
#   TEST_RUN        "true" when started by hand to try the reporter
# Prints the issue's URL.
set -euo pipefail

: "${GH_TOKEN:?GH_TOKEN is not set}"
: "${RUN_URL:?}" "${REPO:?}" "${SHA:?}"

if [[ -z ${REPORT:-} ]]; then
  echo "No gaps, so nothing to report." >&2
  exit 0
fi

source "$(dirname "${BASH_SOURCE[0]}")/issues.sh"

title='Missing or leftover Sprites and Item icons'
list_id=$(printf '%s' "$REPORT" | cksum | tr ' ' '-')
body="$REPORT

For a missing one, add its row to \`packages/core/src/sprites.ts\` or \`icons.ts\`; for a leftover one, remove the row. Then run \`pnpm sprites:update\`. A picture PokeAPI doesn't have yet has to wait.

- Run: $RUN_URL
- Commit: [\`${SHA:0:7}\`](https://github.com/$REPO/commit/$SHA)
- List ID: \`$list_id\`"
if [[ ${TEST_RUN:-} == true ]]; then
  body="$body

This is a test of the reporter, started by hand, not a real gap."
fi

found=$(find_open_issue "$title" Task)

if [[ -z $found ]]; then
  create_issue "$title" "The daily check of Sprites and Item icons against Champions found gaps.

$body" Task Chore
  exit 0
fi

# The newest List ID the issue holds: a comment's, or else its description's.
reported=$(jq -r '[.body, (.comments | sort_by(.createdAt) | .[].body)]
  | map((. // "") | capture("List ID: `(?<id>[0-9-]+)`").id)
  | last // empty' <<<"$found")
if [[ $reported == "$list_id" ]]; then
  echo "The list hasn't changed since the last report, so no comment." >&2
else
  comment_on_issue "$(jq -r '.number' <<<"$found")" "The list has changed:

$body"
fi
jq -r '.url' <<<"$found"
