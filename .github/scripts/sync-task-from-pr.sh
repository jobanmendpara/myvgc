#!/usr/bin/env bash
# Moves the Orbit tasks a PR finishes along with the PR (ADR 48), as GitHub did for issues. Run by
# .github/workflows/orbit-task.yml; tested by scripts/sync-task-from-pr.test.ts with a stub Orbit.
#
# A PR finishes the tasks its body names on lines of their own that start "Closes MYVGC-12". No
# other wording counts, so "Related to MYVGC-12" and "doesn't close MYVGC-12" move nothing.
#   open      the task goes to In review, with a comment linking the PR
#   merged    Done
#   closed    from In review back to In progress
# A task that is already Done, Not planned or Duplicate stays as it is. Exits 1 when Orbit fails or
# a named task doesn't exist, after trying the others.
#
# Reads from the environment:
#   ORBIT_URL, ORBIT_TOKEN   see orbit.sh
#   PR_BODY         the PR's description
#   PR_STATE        open or closed
#   PR_MERGED       "true" when it was merged
#   PR_URL          the PR's page
set -euo pipefail

: "${PR_STATE:?}" "${PR_URL:?}"

key=${ORBIT_PROJECT_KEY:-MYVGC}
# A `\b` isn't portable in grep -E, so what follows the number is matched and then cut off.
tasks=$(tr -d '\r' <<<"${PR_BODY:-}" | grep -ioE "^[[:space:]]*closes $key-[0-9]+([^0-9a-z-]|\$)" |
  grep -ioE "$key-[0-9]+" | tr '[:lower:]' '[:upper:]' | sort -u || true)
if [[ -z $tasks ]]; then
  echo "The PR closes no $key task, so nothing to move."
  exit 0
fi

source "$(dirname "${BASH_SOURCE[0]}")/orbit.sh"
orbit_connect

if [[ $PR_STATE == open ]]; then
  target='In review'
elif [[ ${PR_MERGED:-} == true ]]; then
  target='Done'
else
  target='In progress'
fi
target_id=$(orbit_id "$orbit_statuses" "$target")
review_id=$(orbit_id "$orbit_statuses" 'In review')

# move_task <identifier>
move_task() {
  local task status attempt
  # Orbit refuses a write made from an old read, so read again and retry when someone edited it.
  for attempt in 1 2 3; do
    task=$(orbit_api GET "$orbit_ws/tasks/$1") || return 1
    status=$(jq -r '.status_id' <<<"$task")
    case $(orbit_category "$status") in
      completed | cancelled | duplicate)
        echo "$1 is already closed, so it stays."
        return 0
        ;;
    esac
    if [[ $status == "$target_id" ]]; then
      echo "$1 is already $target."
      return 0
    fi
    if [[ $target == 'In progress' && $status != "$review_id" ]]; then
      echo "$1 isn't In review, so it stays."
      return 0
    fi
    if orbit_send PATCH "$orbit_ws/tasks/$1" "$(jq -c --arg status "$target_id" \
      '{expected_version: .version, status_id: $status}' <<<"$task")" >/dev/null; then
      echo "$1 moved to $target."
      if [[ $target == 'In review' ]]; then
        comment_on_task "$1" "In review: $PR_URL" || return 1
      fi
      return 0
    fi
    echo "Attempt $attempt to move $1 failed." >&2
  done
  return 1
}

failed=0
while IFS= read -r identifier; do
  move_task "$identifier" || failed=1
done <<<"$tasks"
exit "$failed"
