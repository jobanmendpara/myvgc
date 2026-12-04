#!/usr/bin/env bash
# Opens a Chore in Linear (team DEV, project MyVGC) listing the Sprites and Item icons out of step
# with Champions, or comments on the one already open (DEV-482, ADR 42). Run daily by
# .github/workflows/picture-gaps.yml; tested by scripts/report-picture-gaps.test.ts with a stub
# `curl`.
#
# The issue has one fixed title. Each report ends in a "List ID", a checksum of its list, and the
# open issue gets a comment only when the list differs from the newest one it holds, so a gap that
# waits weeks for its picture doesn't add a comment a day. Exits 1 when Linear refuses or can't be
# reached.
#
# Reads from the environment:
#   LINEAR_API_KEY  a personal API key (Read, Create issues, Create comments; team DEV)
#   REPORT          the list, as `pnpm --filter @myvgc/core pictures:gaps` prints it; empty when
#                   there are no gaps, and then nothing is done
#   RUN_URL         this run's page
#   REPO            owner/name, for the commit link
#   SHA             the commit checked
#   TEST_RUN        "true" when started by hand to try the reporter
# Prints the issue's URL.
set -euo pipefail

: "${LINEAR_API_KEY:?LINEAR_API_KEY is not set}"
: "${RUN_URL:?}" "${REPO:?}" "${SHA:?}"

if [[ -z ${REPORT:-} ]]; then
  echo "No gaps, so nothing to report." >&2
  exit 0
fi

source "$(dirname "${BASH_SOURCE[0]}")/linear.sh"
# Not secret: Linear's ID for the label Chore.
CHORE_LABEL_ID=855d52ab-b02a-4d91-bfe9-52eedf4495d6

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

found=$(find_open_issue "$title" Chore 'description comments(first: 250) { nodes { body createdAt } }')
id=$(jq -r '.data.issues.nodes[0].id // empty' <<<"$found")

if [[ -z $id ]]; then
  create_issue "$title" "The daily check of Sprites and Item icons against Champions found gaps.

$body" "$CHORE_LABEL_ID" issue
  exit 0
fi

# The newest List ID the issue holds: a comment's, or else its description's.
reported=$(jq -r '.data.issues.nodes[0]
  | [.description, (.comments.nodes | sort_by(.createdAt) | .[].body)]
  | map((. // "") | capture("List ID: `(?<id>[0-9-]+)`").id)
  | last // empty' <<<"$found")
if [[ $reported == "$list_id" ]]; then
  echo "The list hasn't changed since the last report, so no comment." >&2
else
  comment_on_issue "$id" "The list has changed:

$body"
fi
jq -r '.data.issues.nodes[0].url' <<<"$found"
