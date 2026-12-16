#!/usr/bin/env bash
# Opens a Chore in Orbit listing the Sprites and Item icons out of step with Champions, or comments
# on the one already open (DEV-482, ADR 42, ADR 48). Run daily by .github/workflows/picture-gaps.yml;
# tested by scripts/report-picture-gaps.test.ts with a stub Orbit.
#
# The task has one fixed title. Each report ends in a "List ID", a checksum of its list, and the
# open task gets a comment only when the list differs from the newest one it holds, so a gap that
# waits weeks for its picture doesn't add a comment a day. Exits 1 when Orbit fails.
#
# Reads from the environment:
#   ORBIT_URL, ORBIT_TOKEN   see orbit.sh
#   REPORT          the list, as `pnpm --filter @myvgc/core pictures:gaps` prints it; empty when
#                   there are no gaps, and then nothing is done
#   RUN_URL         this run's page
#   REPO            owner/name, for the commit link
#   SHA             the commit checked
#   TEST_RUN        "true" when started by hand to try the reporter
# Prints the task's identifier, such as MYVGC-12.
set -euo pipefail

: "${RUN_URL:?}" "${REPO:?}" "${SHA:?}"

if [[ -z ${REPORT:-} ]]; then
  echo "No gaps, so nothing to report." >&2
  exit 0
fi

source "$(dirname "${BASH_SOURCE[0]}")/orbit.sh"
orbit_connect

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

found=$(find_open_task "$title")

if [[ -z $found ]]; then
  create_task "$title" "The daily check of Sprites and Item icons against Champions found gaps.

$body" Chore
  exit 0
fi

# The newest List ID the task holds: a comment's, or else its description's.
task=$(jq -r '.identifier' <<<"$found")
comments=$(task_comments "$task")
reported=$(printf '%s\n' "$found" "$comments" | jq -rs '[.[0].description, (.[1] | sort_by(.created_at) | .[].body)]
  | map((. // "") | capture("List ID: `(?<id>[0-9-]+)`").id)
  | last // empty')
if [[ $reported == "$list_id" ]]; then
  echo "The list hasn't changed since the last report, so no comment." >&2
else
  comment_on_task "$task" "The list has changed:

$body"
fi
echo "$task"
