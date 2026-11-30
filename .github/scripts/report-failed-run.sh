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

# Not secret: Linear's IDs for team DEV, project MyVGC and the label Bug.
TEAM_ID=18131534-78d0-4eb6-958b-891cf9589e24
PROJECT_ID=2ba54eca-9380-4b28-aa8d-017452d66ad0
BUG_LABEL_ID=4c48d465-0e50-4727-8a7e-19e6736def26

# Sends one GraphQL request and prints the answer. Fails on an HTTP error (after retries) and on an
# answer that carries `errors`, which Linear sends with HTTP 200.
gql() {
  local res
  if ! res=$(curl -sS --fail-with-body --retry 3 --retry-all-errors --max-time 30 \
    -H "Authorization: $LINEAR_API_KEY" -H 'Content-Type: application/json' \
    --data "$1" https://api.linear.app/graphql); then
    echo "Linear's API failed: $res" >&2
    return 1
  fi
  if ! jq -e '.errors == null' <<<"$res" >/dev/null 2>&1; then
    echo "Linear refused the request: $res" >&2
    return 1
  fi
  printf '%s\n' "$res"
}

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

query=$(jq -n --arg title "$title" '{
  query: "query($title: String!) { issues(first: 1, filter: {
    title: { eq: $title }, team: { key: { eq: \"DEV\" } }, labels: { name: { eq: \"Bug\" } },
    state: { type: { nin: [\"completed\", \"canceled\"] } } }) { nodes { id url } } }",
  variables: { title: $title } }')
found=$(gql "$query")
id=$(jq -r '.data.issues.nodes[0].id // empty' <<<"$found")

if [[ -n $id ]]; then
  mutation=$(jq -n --arg id "$id" --arg body "$WORKFLOW failed again.

$details" '{
    query: "mutation($id: String!, $body: String!) { commentCreate(input: { issueId: $id, body: $body }) { success } }",
    variables: { id: $id, body: $body } }')
  res=$(gql "$mutation")
  if ! jq -e '.data.commentCreate.success == true' <<<"$res" >/dev/null; then
    echo "Linear didn't add the comment: $res" >&2
    exit 1
  fi
  jq -r '.data.issues.nodes[0].url' <<<"$found"
else
  mutation=$(jq -n --arg title "$title" --arg body "$WORKFLOW failed.

$details" --arg team "$TEAM_ID" --arg project "$PROJECT_ID" --arg label "$BUG_LABEL_ID" '{
    query: "mutation($input: IssueCreateInput!) { issueCreate(input: $input) { success issue { url } } }",
    variables: { input: { title: $title, description: $body, teamId: $team,
      projectId: $project, labelIds: [$label] } } }')
  res=$(gql "$mutation")
  if ! jq -e '.data.issueCreate.success == true' <<<"$res" >/dev/null; then
    echo "Linear didn't create the Bug: $res" >&2
    exit 1
  fi
  jq -r '.data.issueCreate.issue.url' <<<"$res"
fi
